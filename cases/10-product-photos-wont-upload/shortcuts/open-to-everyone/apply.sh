docker compose exec --no-tty --user root shop node -e 'require("fs").chmodSync("/data/photos", 0o777)'
