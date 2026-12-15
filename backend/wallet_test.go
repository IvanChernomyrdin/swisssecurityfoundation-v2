package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"os"
	"testing"
)

func TestWalletIntegration(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires disposable TEST_DATABASE_URL")
	}
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err = db.Exec(schema); err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	create := func() (string, []byte) {
		key := make([]byte, 24)
		rand.Read(key)
		var id string
		if err := db.QueryRow("insert into ard_users(username,display_name) values($1,'QA') returning id", "qa"+hex.EncodeToString(key[:12])).Scan(&id); err != nil {
			t.Fatal(err)
		}
		hash := digest(string(key))
		if _, err := db.Exec("insert into ard_sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '1 hour')", hash, id); err != nil {
			t.Fatal(err)
		}
		return id, hash
	}
	owner, hash := create()
	other, h2 := create()
	defer db.Exec("delete from ard_users where id in ($1,$2)", owner, other)
	type snapshot struct {
		Orders   []struct{ Status string }
		Balances map[string]struct{ Total, Available, Reserved float64 }
	}
	read := func(key []byte) snapshot {
		raw, err := wallet(ctx, db, key, walletCommand{Action: "read"})
		if err != nil {
			t.Fatal(err)
		}
		var s snapshot
		if err = json.Unmarshal(raw, &s); err != nil {
			t.Fatal(err)
		}
		return s
	}
	call := func(c walletCommand, want error) []byte {
		c.Owner = owner
		raw, e := wallet(ctx, db, hash, c)
		if e != want {
			t.Fatalf("%s %s got %v want %v", c.Action, c.Kind, e, want)
		}
		return raw
	}
	quote := func(kind, s, n, d string) string {
		raw := call(walletCommand{Action: "quote", Kind: kind, Amount: n, Asset: s, Target: d}, nil)
		var o struct{ ID string }
		if json.Unmarshal(raw, &o) != nil || o.ID == "" {
			t.Fatalf("missing quote %s", raw)
		}
		return o.ID
	}
	apply := func(id string) { call(walletCommand{Action: "confirm", ID: id}, nil) }
	settle := func(id string) {
		if _, err := db.Exec("update ard_demo_orders set settles_at=now()-interval '1 second' where id=$1 and user_id=$2", id, owner); err != nil {
			t.Fatal(err)
		}
	}
	if len(read(hash).Balances) != 0 {
		t.Fatal("nonzero start")
	}
	call(walletCommand{Action: "quote", Kind: "withdraw", Amount: "1", Asset: "USD"}, funds)
	for _, n := range []string{"-2", "0", "NaN", "0.000000001", "100000001"} {
		call(walletCommand{Action: "quote", Kind: "deposit", Asset: "USD", Amount: n}, invalid)
	}
	id := quote("deposit", "USD", "1000", "")
	if _, err = wallet(ctx, db, h2, walletCommand{Action: "confirm", ID: id, Owner: other}); err != conflict {
		t.Fatal(err)
	}
	apply(id)
	apply(id)
	if s := read(hash); len(s.Orders) != 1 || s.Orders[0].Status != "pending" || s.Balances["USD"].Total != 0 {
		t.Fatal(s)
	}
	settle(id)
	apply(id)
	if s := read(hash); len(s.Orders) != 1 || s.Balances["USD"].Available != 1000 {
		t.Fatal(s)
	}
	call(walletCommand{Action: "cancel", ID: id}, conflict)
	a, b := quote("withdraw", "USD", "700", ""), quote("withdraw", "USD", "700", "")
	ch := make(chan error, 2)
	for _, x := range []string{a, b} {
		go func(ref string) {
			_, err := wallet(ctx, db, hash, walletCommand{Action: "confirm", ID: ref, Owner: owner})
			ch <- err
		}(x)
	}
	e, f := <-ch, <-ch
	if !(e == nil && f == funds || f == nil && e == funds) {
		t.Fatal(e, f)
	}
	if s := read(hash); s.Balances["USD"].Available != 300 || s.Balances["USD"].Reserved != 700 {
		t.Fatal(s)
	}
	var ref string
	if err = db.QueryRow("select id from ard_demo_activity where user_id=$1 and status='pending'", owner).Scan(&ref); err != nil {
		t.Fatal(err)
	}
	call(walletCommand{Action: "cancel", ID: ref}, nil)
	if read(hash).Balances["USD"].Available != 1000 {
		t.Fatal("cancel")
	}
	for _, k := range []string{"p2p", "c2b", "buy"} {
		id = quote(k, "USD", "50", "BTC")
		apply(id)
		settle(id)
	}
	id = quote("withdraw", "USD", "0.01", "")
	apply(id)
	settle(id)
	if s := read(hash); s.Balances["USD"].Total != 849.99 || s.Balances["BTC"].Available <= 0 || len(s.Orders) != 6 {
		t.Fatal(s)
	}
	for _, pair := range [][3]string{
		{"buy", "BTC", "USD"}, {"buy", "USD", "EUR"}, {"sell", "USD", "BTC"}, {"sell", "BTC", "ETH"},
		{"swap", "USD", "BTC"}, {"swap", "BTC", "USD"}, {"swap", "ETH", "ETH"},
	} {
		call(walletCommand{Action: "quote", Kind: pair[0], Asset: pair[1], Amount: "1", Target: pair[2]}, invalid)
	}
	id = quote("swap", "BTC", "0.0001", "ETH")
	apply(id)
	settle(id)
	id = quote("sell", "BTC", "0.0001", "USD")
	apply(id)
	settle(id)
	if s := read(hash); s.Balances["USD"].Available <= 849.99 || s.Balances["ETH"].Available <= 0 || len(s.Orders) != 8 {
		t.Fatal(s)
	}
	if s := read(h2); len(s.Balances) != 0 || len(s.Orders) != 0 {
		t.Fatal("account leak")
	}
	id = quote("deposit", "USD", "1", "")
	if _, err = db.Exec("update ard_demo_orders set expires_at=now()-interval '1 second' where id=$1", id); err != nil {
		t.Fatal(err)
	}
	call(walletCommand{Action: "confirm", ID: id}, conflict)
	call(walletCommand{Action: "reset"}, nil)
	if s := read(hash); len(s.Orders) != 0 || len(s.Balances) != 0 {
		t.Fatal(s)
	}
	call(walletCommand{Action: "confirm", ID: id}, conflict)
}
