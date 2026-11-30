# Linear Cleanup Redirect Handling

The source review confirmed one issue. Linear documents a direct HTTP 200 from its revocation endpoint as confirmation. [Linear OAuth Documentation](https://linear.app/developers/oauth-2-0-authentication#revoke-an-access-token)

1. **Medium · Redirects Could Produce False Cleanup Confirmation.** The HTTP client in src/user-raycast-oauth-client.ts followed redirects by default. It could count a destination’s 200 as successful revocation. The fix in 53b6e224 keeps the request at the original endpoint and records redirect status as a private failure reason. The existing 1.5-second request deadline and local token clearing still apply.

The regression used Node’s real HTTP client and a loopback server with fake data. A 307 redirect to a 200 response produced an unexpected success before the fix. Afterward the result was one unconfirmed request with reason http-307. The loopback server saw one request and the saved fake token was cleared. The complete focused run passed 21 tests, and TypeScript passed once the private snapshot had its three workspace dependency links and verification extension file. The test groups and their temporary data retired. [Before Fix](red.tap) · [After Fix](focused.tap) · [Verification](proof.json)

The review applied simplification, security and performance checks to the two-file diff. The fix adds no request or retry. The September 30 record still contains only the generic cleanup warning. The October 1 401 belongs to a separate run. A signed package with this source fix and live revocation evidence remain pending.
