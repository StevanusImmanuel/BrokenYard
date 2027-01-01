#!/bin/sh
echo "Good morning! Opening the shop."
node server.js &
shop=$!
trap 'kill -TERM "$shop"' TERM
wait "$shop"
wait "$shop"
