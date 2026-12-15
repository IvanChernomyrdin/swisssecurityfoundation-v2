FROM golang:1.25-alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY *.go schema.sql ./
RUN go test ./... && CGO_ENABLED=0 go build -trimpath -o /api .
FROM alpine:3.22
RUN apk add --no-cache ca-certificates
COPY --from=builder /api /api
USER 65532:65532
ENTRYPOINT ["/api"]
