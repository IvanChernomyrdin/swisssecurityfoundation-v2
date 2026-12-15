package main

import (
	"context"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

const iterations = 600000
const lifetime = 12 * time.Hour
const cookieName = "ard_session"

type user struct {
	ID       string `json:"id"`
	Username string `json:"username"`
	Name     string `json:"name"`
	Email    string `json:"email"`
}
type command struct {
	Action      string `json:"action"`
	Username    string `json:"username"`
	Code        string `json:"code"`
	Password    string `json:"password"`
	NewPassword string `json:"newPassword"`
	Name        string `json:"name"`
	UserID      string `json:"userId"`
}

var loginPattern = regexp.MustCompile("^[a-z0-9][a-z0-9_.-]{2,47}$")

func digest(s string) []byte { sum := sha256.Sum256([]byte(s)); return sum[:] }
func derive(password string, salt []byte, rounds int) []byte {
	key, err := pbkdf2.Key(sha256.New, password, salt, rounds, 32)
	if err != nil {
		panic("invalid internal key parameters")
	}
	return key
}
func validPassword(s string) bool {
	n := utf8.RuneCountInString(s)
	return n >= 15 && n <= 128 && strings.TrimSpace(s) != ""
}

// Per-process limits also cover local deployments without the Worker rate limiter.
type gate struct {
	sync.Mutex
	until    time.Time
	attempts map[string]int
	count    int
}

func (g *gate) allow(key string) bool {
	g.Lock()
	defer g.Unlock()
	if time.Now().After(g.until) {
		g.attempts = make(map[string]int)
		g.count = 0
		g.until = time.Now().Add(1 * time.Minute)
	}
	if g.count >= 90 || g.attempts[key] >= 8 {
		return false
	}
	g.count++
	g.attempts[key]++
	return true
}

var denied = errors.New("denied")

func current(ctx context.Context, db *sql.DB, hash []byte) (user, error) {
	var u user
	err := db.QueryRowContext(ctx, `SELECT u.id,u.username,u.display_name,coalesce(u.email,'')
 FROM ard_sessions s JOIN ard_users u ON u.id=s.user_id
 WHERE s.token_hash=$1 AND s.expires_at>now() AND u.is_active`, hash).Scan(&u.ID, &u.Username, &u.Name, &u.Email)
	return u, err
}

func setPassword(ctx context.Context, tx *sql.Tx, id, password string) error {
	salt := make([]byte, 16)
	rand.Read(salt)
	_, err := tx.ExecContext(ctx, `UPDATE ard_users SET password_hash=$2,salt=$3,iterations=$4,
 invite_hash=NULL,invite_until=NULL WHERE id=$1`, id, derive(password, salt, iterations), salt, iterations)
	return err
}

// Lock the user until commit so two simultaneous requests cannot reuse an invite.
func authenticate(ctx context.Context, db *sql.DB, c command, prev []byte) (string, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	var id string
	if c.Action == "activate" {
		err = tx.QueryRowContext(ctx, `SELECT id FROM ard_users WHERE username=$1 AND is_active
  AND invite_hash=$2 AND invite_until>clock_timestamp() AND password_hash IS NULL FOR UPDATE`, c.Username, digest(strings.TrimSpace(c.Code))).Scan(&id)
		if err != nil {
			return "", err
		}
		if err = setPassword(ctx, tx, id, c.Password); err != nil {
			return "", err
		}
	} else {
		var salt, stored []byte
		var rounds int
		err = tx.QueryRowContext(ctx, `SELECT id,password_hash,salt,iterations FROM ard_users
  WHERE username=$1 AND is_active AND password_hash IS NOT NULL FOR UPDATE`, c.Username).Scan(&id, &stored, &salt, &rounds)
		if errors.Is(err, sql.ErrNoRows) {
			derive(c.Password, make([]byte, 16), iterations)
			return "", denied
		}
		if err != nil {
			return "", err
		}
		if subtle.ConstantTimeCompare(stored, derive(c.Password, salt, rounds)) != 1 {
			return "", denied
		}
		if c.Action == "change" {
			var ok bool
			err = tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM ard_sessions WHERE user_id=$1 AND token_hash=$2 AND expires_at>now())", id, prev).Scan(&ok)
			if err != nil {
				return "", err
			}
			if !ok {
				return "", denied
			}
			if err = setPassword(ctx, tx, id, c.NewPassword); err != nil {
				return "", err
			}
		}
	}
	if _, err = tx.ExecContext(ctx, "DELETE FROM ard_sessions WHERE token_hash=$1 OR expires_at<=now()", prev); err != nil {
		return "", err
	}
	raw := make([]byte, 32)
	rand.Read(raw)
	token := base64.RawURLEncoding.EncodeToString(raw)
	if _, err = tx.ExecContext(ctx, "INSERT INTO ard_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '12 hours')", digest(token), id); err != nil {
		return "", err
	}
	if _, err = tx.ExecContext(ctx, "UPDATE ard_users SET last_login_at=now() WHERE id=$1", id); err != nil {
		return "", err
	}
	return token, tx.Commit()
}

func portalHandler(db *sql.DB) http.Handler {
	var limits gate
	slots := make(chan struct{}, 4)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "private, no-store")
		w.Header().Set("Content-Type", "application/json")
		reject := func(code int) { w.WriteHeader(code); io.WriteString(w, "{}") }
		fail := func(err error) {
			if errors.Is(err, sql.ErrNoRows) || errors.Is(err, denied) {
				reject(401)
			} else {
				reject(503)
			}
		}
		// Accept only the server adapter. It validates browser origin and forwards no Origin.
		if r.Header.Get("X-Arven-Portal") != "1" || r.Header.Get("Origin") != "" {
			reject(403)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 7*time.Second)
		defer cancel()
		var hash []byte
		if cookie, err := r.Cookie(cookieName); err == nil && len(cookie.Value) == 43 {
			hash = digest(cookie.Value)
		}
		sendCookie := func(token string) {
			age := int(lifetime.Seconds())
			if token == "" {
				age = -1
			}
			http.SetCookie(w, &http.Cookie{Name: cookieName, Value: token, HttpOnly: true, Path: "/", SameSite: http.SameSiteLaxMode, Secure: r.Header.Get("X-Arven-Local") != "1", MaxAge: age})
		}
		if r.Method == "GET" {
			if hash == nil {
				reject(401)
				return
			}
			u, err := current(ctx, db, hash)
			if err != nil {
				fail(err)
				return
			}
			json.NewEncoder(w).Encode(u)
			return
		}
		if r.Method != "POST" {
			reject(405)
			return
		}
		var c command
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		decoder.DisallowUnknownFields()
		if r.Header.Get("Content-Type") != "application/json" || decoder.Decode(&c) != nil || decoder.Decode(&struct{}{}) != io.EOF {
			reject(400)
			return
		}
		switch c.Action {
		case "logout":
			if hash != nil {
				if _, err := db.ExecContext(ctx, "DELETE FROM ard_sessions WHERE token_hash=$1", hash); err != nil {
					fail(err)
					return
				}
			}
			sendCookie("")
			w.WriteHeader(204)
			return
		case "profile", "change", "logoutAll":
			u, err := current(ctx, db, hash)
			if err != nil {
				fail(err)
				return
			}
			if u.ID != c.UserID {
				reject(401)
				return
			}
			c.Username = u.Username
			if c.Action == "profile" {
				c.Name = strings.TrimSpace(c.Name)
				if c.Name == "" || utf8.RuneCountInString(c.Name) > 50 || strings.ContainsRune(c.Name, 0) {
					reject(400)
					return
				}
				_, err = db.ExecContext(ctx, "UPDATE ard_users SET display_name=$2 WHERE id=$1 AND is_active", u.ID, c.Name)
				if err != nil {
					fail(err)
					return
				}
				w.WriteHeader(204)
				return
			}
			if c.Action == "logoutAll" {
				if _, err = db.ExecContext(ctx, "DELETE FROM ard_sessions WHERE user_id=$1", u.ID); err != nil {
					fail(err)
					return
				}
				sendCookie("")
				w.WriteHeader(204)
				return
			}
			if !validPassword(c.NewPassword) || c.Password == c.NewPassword {
				reject(422)
				return
			}
		case "login", "activate":
			c.Username = strings.ToLower(strings.TrimSpace(c.Username))
			if !loginPattern.MatchString(c.Username) {
				reject(401)
				return
			}
			if c.Action == "activate" && !validPassword(c.Password) {
				reject(422)
				return
			}
		default:
			reject(400)
			return
		}
		if !limits.allow(c.Username) {
			reject(429)
			return
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			reject(429)
			return
		}
		token, err := authenticate(ctx, db, c, hash)
		if err != nil {
			fail(err)
			return
		}
		sendCookie(token)
		w.WriteHeader(204)
	})
}
