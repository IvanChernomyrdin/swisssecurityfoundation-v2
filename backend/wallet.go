package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"regexp"
	"slices"
	"time"
)

// The browser supplies intent only. Prices, fees, balances and final states
// come from the server. No endpoint accepts a destination or real payment.
type walletCommand struct {
	Action string `json:"action"`
	Owner  string `json:"owner"`
	ID     string `json:"id"`
	Kind   string `json:"kind"`
	Asset  string `json:"asset"`
	Amount string `json:"amount"`
	Target string `json:"target"`
}

var amountPattern = regexp.MustCompile(`^[0-9]{1,9}([.][0-9]{1,8})?$`)
var uuidPattern = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)

func isFiat(s string) bool { return s == "USD" || s == "EUR" || s == "CHF" }

var samplePrices = map[string]string{
	"BTC": "48000", "ETH": "1600", "SOL": "62", "USDT": "1", "USDC": "1", "XRP": "0.8",
	"BNB": "440", "ADA": "0.14", "DOGE": "0.05", "LTC": "40", "EUR": "1.08", "CHF": "1.16",
}

var invalid = errors.New("invalid request")
var funds = errors.New("insufficient funds")
var conflict = errors.New("expired or already processed")
var unavailable = errors.New("price unavailable")

// Read the latest snapshots for both legs in a single statement.
func rates(ctx context.Context, tx *sql.Tx, a, b string) (string, string, string, error) {
	rows, err := tx.QueryContext(ctx, `
 WITH recent AS (SELECT DISTINCT ON(source) source, quotes FROM ard_market_snapshots ORDER BY source, fetched_at DESC)
 SELECT item->>'symbol',item->>'price',item->>'source' FROM recent,
 LATERAL jsonb_array_elements(quotes) AS item WHERE item->>'symbol' IN ($1,$2)`, a, b)
	if err != nil {
		return "", "", "", err
	}
	defer rows.Close()
	prices := map[string]string{"USD": "1"}
	providers := map[string]string{}
	for rows.Next() {
		var symbol, price, source string
		if err := rows.Scan(&symbol, &price, &source); err != nil {
			return "", "", "", err
		}
		prices[symbol] = price
		providers[symbol] = source
	}
	if err := rows.Err(); err != nil {
		return "", "", "", err
	}
	source := ""
	for _, s := range []string{a, b} {
		if s == "" || s == "USD" {
			continue
		}
		if prices[s] == "" {
			if samplePrices[s] == "" {
				return "", "", "", unavailable
			}
			prices[s] = samplePrices[s]
			providers[s] = "sample"
		}
		if source == "" {
			source = providers[s]
		} else if source != providers[s] {
			source += " + " + providers[s]
		}
	}
	if b == "" {
		return prices[a], "1", "sandbox", nil
	}
	return prices[a], prices[b], source, nil
}

func makeQuote(ctx context.Context, tx *sql.Tx, uid string, c walletCommand) ([]byte, error) {
	fee, ok := map[string]int{"deposit": 0, "withdraw": 0, "buy": 10, "sell": 10, "swap": 10, "p2p": 40, "c2b": 30}[c.Kind]
	single := c.Kind == "deposit" || c.Kind == "withdraw"
	if !ok || !amountPattern.MatchString(c.Amount) || !ticker.MatchString(c.Asset) || c.Target == c.Asset ||
		single != (c.Target == "") || (!single && !ticker.MatchString(c.Target)) ||
		(c.Kind == "buy" && (!isFiat(c.Asset) || isFiat(c.Target))) ||
		(c.Kind == "sell" && (isFiat(c.Asset) || !isFiat(c.Target))) ||
		(c.Kind == "swap" && (isFiat(c.Asset) || isFiat(c.Target))) ||
		((c.Kind == "p2p" || c.Kind == "c2b") && isFiat(c.Asset) == isFiat(c.Target)) {
		return nil, invalid
	}
	p, q, source, err := rates(ctx, tx, c.Asset, c.Target)
	// A missing price must never prevent withdrawing an existing virtual asset.
	if c.Kind == "withdraw" && errors.Is(err, unavailable) {
		p, q, source, err = "1", "1", "sandbox", nil
	}
	if err != nil {
		return nil, err
	}
	var raw []byte
	err = tx.QueryRowContext(ctx, `
 WITH numbers AS (
 SELECT $4::numeric AS n, round($4::numeric*$5::numeric/10000,8) AS fee, nullif($6::text,'') AS dest
 ), calculation AS (
 SELECT *, CASE WHEN dest IS NOT NULL THEN trunc((n-fee)*$7::numeric/$8::numeric,8) END AS got
 FROM numbers
 ), added AS (
 INSERT INTO ard_demo_orders(user_id,kind,asset,amount,fee,target,received,source)
 SELECT $1,$2,$3,n,fee,dest,got,$9 FROM calculation
 WHERE n>0 AND n<=100000000 AND (dest IS NULL OR got BETWEEN 0.00000001 AND 100000000)
 RETURNING *
 )
 SELECT json_build_object('id',id,'type',kind,'asset',asset,'amount',amount,'fee',fee,'to',target,
 'receive',received,'source',source,'ttl',60) FROM added`, uid, c.Kind, c.Asset, c.Amount, fee, c.Target, p, q, source).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, invalid
	}
	if err != nil {
		return nil, err
	}
	if c.Kind != "deposit" {
		if err = checkFunds(ctx, tx, uid, c.Asset, c.Amount); err != nil {
			return nil, err
		}
	}
	return raw, nil
}
func checkFunds(ctx context.Context, tx *sql.Tx, uid, asset, n string) error {
	var enough bool
	err := tx.QueryRowContext(ctx, `SELECT coalesce((SELECT available FROM ard_demo_balances
 WHERE user_id=$1 AND symbol=$2),0)>=$3::numeric`, uid, asset, n).Scan(&enough)
	if err != nil {
		return err
	}
	if !enough {
		return funds
	}
	return nil
}

// The user row is locked before checking available funds. A confirmed quote ID
// doubles as its idempotency key and cannot create a second debit or credit.
func changeOrder(ctx context.Context, tx *sql.Tx, uid string, c walletCommand) error {
	if c.Action == "reset" {
		_, err := tx.ExecContext(ctx, "UPDATE ard_demo_orders SET archived_at=clock_timestamp() WHERE user_id=$1 AND archived_at IS NULL", uid)
		return err
	}
	if !uuidPattern.MatchString(c.ID) {
		return invalid
	}
	var kind, symbol, n string
	var submitted, cancelled bool
	err := tx.QueryRowContext(ctx, `SELECT kind,asset,amount::text,submitted_at IS NOT NULL,cancelled_at IS NOT NULL
 FROM ard_demo_orders WHERE id=$1 AND user_id=$2 AND archived_at IS NULL FOR UPDATE`, c.ID, uid).Scan(&kind, &symbol, &n, &submitted, &cancelled)
	if errors.Is(err, sql.ErrNoRows) {
		return conflict
	}
	if err != nil {
		return err
	}
	var result sql.Result
	switch c.Action {
	case "confirm":
		if submitted {
			return nil
		}
		if kind != "deposit" {
			if err = checkFunds(ctx, tx, uid, symbol, n); err != nil {
				return err
			}
		}
		result, err = tx.ExecContext(ctx, `UPDATE ard_demo_orders SET submitted_at=statement_timestamp(),
    settles_at=statement_timestamp()+interval '6 seconds' WHERE id=$1 AND user_id=$2
    AND submitted_at IS NULL AND expires_at>clock_timestamp()`, c.ID, uid)
	case "cancel":
		if cancelled {
			return nil
		}
		result, err = tx.ExecContext(ctx, `UPDATE ard_demo_orders SET cancelled_at=clock_timestamp()
   WHERE id=$1 AND user_id=$2 AND settles_at>clock_timestamp()`, c.ID, uid)
	default:
		return invalid
	}
	if err != nil {
		return err
	}
	count, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if count == 0 {
		return conflict
	}
	return nil
}

const readWallet = `
SELECT json_build_object(
 'owner',$1::uuid,
 'balances',coalesce((SELECT json_object_agg(symbol,json_build_object(
   'total',total,'available',available,'reserved',reserved))
 FROM ard_demo_balances WHERE user_id=$1),'{}'::json),
 'orders',coalesce((SELECT json_agg(json_build_object(
 'id',id,'asset',asset,'type',kind,'amount',amount,'to',target,'receive',received,'fee',fee,
 'time',floor(extract(epoch from submitted_at)*1000),'status',status,'source',source)
 ORDER BY submitted_at DESC,id)
 FROM ard_demo_activity WHERE user_id=$1),'[]'::json))`

func wallet(ctx context.Context, db *sql.DB, hash []byte, c walletCommand) ([]byte, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	var uid string
	query := `SELECT u.id FROM ard_users u JOIN ard_sessions s ON s.user_id=u.id
 WHERE s.token_hash=$1 AND s.expires_at>now() AND u.is_active`
	if c.Action != "read" {
		query += " FOR UPDATE OF u"
	}
	err = tx.QueryRowContext(ctx, query, hash).Scan(&uid)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, denied
	}
	if err != nil {
		return nil, err
	}
	if c.Action != "read" && c.Owner != uid {
		return nil, denied
	}
	var raw []byte
	if c.Action == "quote" {
		raw, err = makeQuote(ctx, tx, uid, c)
	} else {
		if c.Action != "read" {
			err = changeOrder(ctx, tx, uid, c)
		}
		if err == nil {
			err = tx.QueryRowContext(ctx, readWallet, uid).Scan(&raw)
		}
	}
	if err != nil {
		return nil, err
	}
	return raw, tx.Commit()
}
func walletHandler(db *sql.DB) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "private, no-store")
		w.Header().Set("Content-Type", "application/json")
		if r.Header.Get("X-Arven-Portal") != "1" || r.Header.Get("Origin") != "" {
			w.WriteHeader(403)
			return
		}
		cookie, err := r.Cookie(cookieName)
		if err != nil || len(cookie.Value) != 43 {
			w.WriteHeader(401)
			return
		}
		c := walletCommand{Action: "read"}
		if r.Method == "POST" {
			dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
			dec.DisallowUnknownFields()
			if r.Header.Get("Content-Type") != "application/json" || dec.Decode(&c) != nil || dec.Decode(&struct{}{}) != io.EOF ||
				!slices.Contains([]string{"quote", "confirm", "cancel", "reset"}, c.Action) {
				w.WriteHeader(400)
				return
			}
		} else if r.Method != "GET" {
			w.WriteHeader(405)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
		defer cancel()
		raw, err := wallet(ctx, db, digest(cookie.Value), c)
		switch err {
		case nil:
			w.Write(raw)
		case invalid:
			w.WriteHeader(400)
		case denied:
			w.WriteHeader(401)
		case funds:
			w.WriteHeader(422)
		case conflict:
			w.WriteHeader(409)
		case unavailable:
			w.WriteHeader(424)
		default:
			log.Printf("wallet: %v", err)
			w.WriteHeader(503)
		}
	})
}
