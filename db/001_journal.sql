CREATE TABLE IF NOT EXISTS journal_posts (
    slug text PRIMARY KEY,
    image text NOT NULL CHECK (image IN ('records', 'traces', 'control')),
    published_at timestamptz,
    translations jsonb NOT NULL CHECK (translations ?& ARRAY['en', 'de', 'ru'])
);
CREATE INDEX IF NOT EXISTS journal_published_at_idx ON journal_posts (published_at DESC, slug);