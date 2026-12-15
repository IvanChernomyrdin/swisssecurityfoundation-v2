package main

import (
	"bytes"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestPasswordRules(t *testing.T) {
	for _, s := range []string{"", strings.Repeat("x", 14), strings.Repeat(" ", 22), strings.Repeat("a", 129)} {
		if validPassword(s) {
			t.Fatal("invalid length accepted")
		}
	}
	if !validPassword(strings.Repeat("文", 15)) {
		t.Fatal("count characters, not bytes")
	}
}

func TestBrowserCannotPostDirectly(t *testing.T) {
	r := httptest.NewRequest("POST", "/v1/session", nil)
	r.Header.Set("Origin", "https://example.invalid")
	r.Header.Set("X-Arven-Portal", "1")
	w := httptest.NewRecorder()
	portalHandler(nil).ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatal(w.Code)
	}
}
func TestRateLimit(t *testing.T) {
	var g gate
	for i := 0; i < 8; i++ {
		if !g.allow("a") {
			t.Fatal(i)
		}
	}
	if g.allow("a") || !g.allow("b") {
		t.Fatal("unexpected per-user throttle")
	}
	g.until = time.Now().Add(-time.Minute)
	if !g.allow("a") {
		t.Fatal("window not reset")
	}
}

// Only run with an explicit, disposable PostgreSQL test database.
func TestPortalIntegration(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL to run the PostgreSQL test")
	}
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err = db.Exec(schema); err != nil {
		t.Fatal(err)
	}
	random := make([]byte, 16)
	rand.Read(random)
	login := "test" + hex.EncodeToString(random)
	rand.Read(random)
	password := hex.EncodeToString(random)
	var code string
	if err = db.QueryRow("select ard_create_user($1)", login).Scan(&code); err != nil {
		t.Fatal(err)
	}
	defer db.Exec("delete from ard_users where username=$1", login)
	h := portalHandler(db)
	call := func(want int, c command, cookie *http.Cookie) *httptest.ResponseRecorder {
		body, _ := json.Marshal(c)
		method := "POST"
		if c.Action == "" {
			method = "GET"
		}
		r := httptest.NewRequest(method, "/v1/session", bytes.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Arven-Portal", "1")
		if cookie != nil {
			r.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s wanted %d got %d", c.Action, want, w.Code)
		}
		if strings.Contains(w.Body.String(), password) || strings.Contains(w.Body.String(), code) {
			t.Fatal("secret in response")
		}
		return w
	}
	activate := command{Action: "activate", Username: login, Code: code, Password: password}
	signin := command{Action: "login", Username: login, Password: password}
	call(401, command{}, nil)
	call(401, signin, nil)
	cookie := call(204, activate, nil).Result().Cookies()[0]
	if !cookie.Secure || !cookie.HttpOnly || cookie.SameSite != http.SameSiteLaxMode {
		t.Fatal("cookie flags")
	}
	call(401, activate, nil)
	var u user
	if err = json.Unmarshal(call(200, command{}, cookie).Body.Bytes(), &u); err != nil || u.Username != login {
		t.Fatal("profile")
	}
	call(401, command{Action: "profile", UserID: "wrong", Name: "x"}, cookie)
	other := call(204, signin, nil).Result().Cookies()[0]
	call(204, command{Action: "logoutAll", UserID: u.ID}, cookie)
	call(401, command{}, cookie)
	call(401, command{}, other)
	cookie = call(204, signin, nil).Result().Cookies()[0]
	if err = db.QueryRow("select ard_reset_access($1)", login).Scan(&code); err != nil {
		t.Fatal(err)
	}
	call(401, command{}, cookie)
	call(401, signin, nil)
	activate.Code = code
	if _, err = db.Exec("update ard_users set invite_until=now()-interval '1 minute' where id=$1", u.ID); err != nil {
		t.Fatal(err)
	}
	call(401, activate, nil)
	if err = db.QueryRow("select ard_reset_access($1)", login).Scan(&activate.Code); err != nil {
		t.Fatal(err)
	}
	cookie = call(204, activate, nil).Result().Cookies()[0]
	if _, err = db.Exec("update ard_sessions set expires_at=now() where user_id=$1", u.ID); err != nil {
		t.Fatal(err)
	}
	call(401, command{}, cookie)
}
