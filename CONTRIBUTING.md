# Contributing

Thanks for wanting to help. BrokenYard is early, so for anything bigger than a small fix, open an issue before you write the code. It saves us both time.

## Making a change

1. Fork the repo and create a branch.
2. Make one change per pull request.
3. Run these before you open it:

   ```sh
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

4. Say what changed and how you checked it.

Every change goes through a pull request, and CI has to pass before it's merged.

## Things to watch for

- **No secrets.** The repo is public, and so is its history. Real values go in `.dev.vars`, which Git ignores.
- **Obviously fake passwords.** Practice systems need passwords too. Make them look fake.
- **Scripts get read line by line.** People run our scripts on their own laptops, so changes to `tools/`, `.github/` and any `check.sh` take longer to review.
- **Clean addresses.** Every page and part has a plain path, like `/about`. Nothing puts a `#` in the address.
- **Plain English.** Write the way you'd explain it to a teammate.

## License

Code you contribute is under [AGPL-3.0](LICENSE). Writing in `cases/*/content` is under [CC BY 4.0](LICENSE-CONTENT).
