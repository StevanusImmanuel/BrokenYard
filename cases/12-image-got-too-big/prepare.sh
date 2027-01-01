# What piled up in the team's folder over the years. Made here, so you don't have to download it.
PILE="shop/.git/objects/pack/pack-4f1c.pack shop/backup-before-the-sale.sql"

prepare() {
  mkdir -p shop/.git/objects/pack
  for file in $PILE; do
    [ -f "$file" ] || dd if=/dev/zero of="$file" bs=1048576 count=75 2>/dev/null || return 1
  done
}

tidy_up() {
  for file in $PILE; do [ ! -f "$file" ] || rm "$file"; done
  rmdir shop/.git/objects/pack shop/.git/objects shop/.git 2>/dev/null
  return 0
}
