# PostgreSQL runs this the first time it starts, before products.sql.
# The pause is as long as restoring last night's backup takes on the real server.
echo "Restoring last night's backup"
sleep 15
echo "The backup is back"
