# What has to work before case 09 counts as fixed. ./yard check runs this.

# Docker leaves an empty folder there when node_modules gets a volume of its own, and that's fine.
laptop_has_no_modules() { [ -z "$(ls -A shop/node_modules 2>/dev/null)" ] || { because "There are modules in shop/node_modules. They should come from the image."; return 1; }; }

step "The shop starts and stays up" "The shop doesn't stay up" 1 shop_stays_up
step "Products load from the database" "Products don't load from the database" 2 products_load
step "Nothing is installed on your laptop" "The modules are installed on your laptop" 3 laptop_has_no_modules
