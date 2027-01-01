#!/bin/sh
# Gets the shop ready for the day, then opens it.
set -e

echo "Writing today's special on the board"
export SPECIAL="Today: two for one on noodles"

exec node server.js
