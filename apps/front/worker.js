// Everything that needs the API goes on to the Worker in apps/api, as it came in. build.js says what that is.
export default { fetch: (request, env) => env.SITE.fetch(request) };
