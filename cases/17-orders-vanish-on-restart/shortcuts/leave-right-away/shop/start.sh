#!/bin/sh
echo "Good morning! Opening the shop."
trap 'exit 0' TERM
node server.js &
wait
