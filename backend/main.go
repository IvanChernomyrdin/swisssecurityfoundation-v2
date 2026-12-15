package main

import (
	"context"
	"database/sql"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/signal"
	"regexp"
	"strings"
	"syscall"
	"time"

	_ "github.com/lib/pq"
)

//go:embed schema.sql
var schema string

const coins = "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&per_page=50&sparkline=true"
const fx = "https://api.frankfurter.dev/v2/rates?base=USD&quotes=EUR,CHF"

type Quote struct {
	Symbol  string      `json:"symbol"`
	Name    string      `json:"name"`
	Price   json.Number `json:"price"`
	Change  *float64    `json:"change"`
	History []float64   `json:"history"`
	Updated time.Time   `json:"updated"`
	Source  string      `json:"source"`
}
type coin struct {
	Symbol  string      `json:"symbol"`
	Name    string      `json:"name"`
	Price   json.Number `json:"current_price"`
	Change  *float64    `json:"price_change_percentage_24h"`
	Updated time.Time   `json:"last_updated"`
	Curve   struct {
		Price []float64 `json:"price"`
	} `json:"sparkline_in_7d"`
}
type rate struct {
	Date, Quote string
	Rate        float64
}

var ticker = regexp.MustCompile("^[A-Z0-9_]{1,16}$")

func convert(data []coin) []Quote {
	seen := map[string]bool{"USD": true, "EUR": true, "CHF": true}
	out := []Quote{}
	for _, v := range data {
		s := strings.ToUpper(v.Symbol)
		p, err := v.Price.Float64()
		if err != nil || p <= 0 || seen[s] || !ticker.MatchString(s) || v.Updated.IsZero() || len(v.Name) > 120 {
			continue
		}
		seen[s] = true
		history := make([]float64, 0, 168)
		for _, n := range v.Curve.Price {
			if n > 0 {
				history = append(history, n)
			}
		}
		if len(history) > 168 {
			history = history[len(history)-168:]
		}
		out = append(out, Quote{s, v.Name, v.Price, v.Change, history, v.Updated, "CoinGecko"})
	}
	return out
}
func read(ctx context.Context, url string, dst any) error {
	req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "ArvenRidgeMarketDemo/1.0")
	if key := os.Getenv("COINGECKO_DEMO_KEY"); key != "" && url == coins {
		req.Header.Set("x-cg-demo-api-key", key)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("provider HTTP %d", resp.StatusCode)
	}
	return json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(dst)
}

func store(ctx context.Context, db *sql.DB, source string, quotes []Quote) error {
	if len(quotes) == 0 {
		return errors.New("empty feed")
	}
	data, err := json.Marshal(quotes)
	if err != nil {
		return err
	}
	_, err = db.ExecContext(ctx, "INSERT INTO ard_market_snapshots(source,quotes) VALUES($1,$2::jsonb)", source, string(data))
	return err
}
func poll(ctx context.Context, db *sql.DB, source string) error {
	ctx, cancel := context.WithTimeout(ctx, 18*time.Second)
	defer cancel()
	if source == "crypto" {
		var list []coin
		if err := read(ctx, coins, &list); err != nil {
			return err
		}
		return store(ctx, db, source, convert(list))
	}
	var rates []rate
	if err := read(ctx, fx, &rates); err != nil {
		return err
	}
	var out []Quote
	for _, r := range rates {
		day, err := time.Parse("2006-01-02", r.Date)
		if err != nil || r.Rate <= 0 || (r.Quote != "CHF" && r.Quote != "EUR") {
			continue
		}
		name := map[string]string{"CHF": "Swiss franc", "EUR": "Euro"}[r.Quote]
		out = append(out, Quote{r.Quote, name, json.Number(fmt.Sprintf("%.12f", 1/r.Rate)), nil, []float64{}, day, "Frankfurter"})
	}
	return store(ctx, db, source, out)
}
func collect(ctx context.Context, db *sql.DB, source string, interval time.Duration) {
	timer := time.NewTicker(interval)
	defer timer.Stop()
	for {
		if err := poll(ctx, db, source); err != nil {
			log.Printf("%s: %v", source, err)
		} else {
			log.Printf("%s snapshot stored", source)
		}
		if source == "crypto" {
			_, _ = db.ExecContext(ctx, "DELETE FROM ard_demo_orders WHERE submitted_at IS NULL AND expires_at < now() - interval '1 day'")
		}
		if _, err := db.ExecContext(ctx, "DELETE FROM ard_market_snapshots WHERE fetched_at < now() - interval '30 days'"); err != nil && ctx.Err() == nil {
			log.Print(err)
		}
		select {
		case <-ctx.Done():
			return
		case <-timer.C:
		}
	}
}
func routes(db *sql.DB) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("/v1/session", portalHandler(db))
	mux.Handle("/v1/wallet", walletHandler(db))
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		if db.PingContext(r.Context()) != nil {
			http.Error(w, "database unavailable", 503)
			return
		}
		w.WriteHeader(204)
	})
	mux.HandleFunc("GET /v1/markets", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()
		var payload []byte
		err := db.QueryRowContext(ctx, `
  SELECT jsonb_object_agg(source,jsonb_build_object('fetched',fetched_at,'quotes',quotes))
  FROM (SELECT DISTINCT ON(source) source, fetched_at,quotes FROM ard_market_snapshots
    ORDER BY source, fetched_at DESC) latest`).Scan(&payload)
		if err != nil || len(payload) == 0 {
			http.Error(w, "market data not ready", 503)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(payload)
	})
	return mux
}
func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		log.Fatal("DATABASE_URL is required")
	}
	db, err := sql.Open("postgres", url)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	db.SetMaxOpenConns(6)
	if _, err = db.ExecContext(ctx, schema); err != nil {
		log.Fatal(err)
	}
	go collect(ctx, db, "crypto", 5*time.Minute)
	go collect(ctx, db, "fiat", 6*time.Hour)
	addr := os.Getenv("LISTEN_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	srv := http.Server{Addr: addr, Handler: routes(db), ReadHeaderTimeout: 4 * time.Second, WriteTimeout: 10 * time.Second, IdleTimeout: 30 * time.Second}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdown)
	}()
	log.Printf("Market API %s", addr)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
