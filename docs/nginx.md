# Nginx settings for JFcars

Docker Compose publishes the JFcars web port on `127.0.0.1` and configures
JFcars to use `X-Real-IP` for rate limiting. Nginx must overwrite the header with
the address it has established for the connection.

In the existing HTTPS server block for `jfcars.4rbl.com`, update the headers
inside the `location /` that proxies to the JFcars container. Keep the existing
TLS settings and `proxy_pass` target. Replace any existing directives for the
headers below in that location.

```nginx
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header CF-Connecting-IP "";
```

For an internet-facing Nginx, `$remote_addr` is the TCP peer's address. If JFcars
receives traffic through a CDN or load balancer, use the Nginx Real IP module
with that proxy's documented header and current address ranges in
`set_real_ip_from`. This lets `$remote_addr` reflect the visitor address for
connections from the trusted proxy. Check that the proxy overwrites the header
it uses and leave direct connections outside the trusted ranges.

Validate and reload on the server after editing the existing site configuration.

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Install the production response headers and include them in the existing HTTPS
server block for this site.

```bash
sudo install -m 0644 ops/nginx/security-headers.conf /etc/nginx/snippets/jfcars-security-headers.conf
```

```nginx
include /etc/nginx/snippets/jfcars-security-headers.conf;
```

On Nginx 1.24, a location with its own `add_header` directives replaces all
inherited headers. Include the snippet there too if such a location serves this
app. Verify that HTTPS and the existing certificate work before deploying HSTS.
Keep the existing HTTP-to-HTTPS redirect. Test and reload Nginx as above, then
inspect the result.

```bash
curl -fsSI https://jfcars.4rbl.com/
```

The Content Security Policy is report-only. Inspect the browser console and
`docker compose logs web | rg 'report-only CSP violation'` after exercising
sign-in, listing photos, uploads, and gallery videos. The reporting endpoint
logs directive names without payload URLs or query strings. Review violations
before enforcing a policy that could block application scripts.

Confirm the Compose port remains loopback-only and the HTTPS health endpoint
returns HTTP 200. If you run an alternate reverse proxy, it must also overwrite
`X-Real-IP` at the boundary. Hosted Cloudflare Workers use Cloudflare's
`CF-Connecting-IP` header instead. Both runtimes use a shared fallback rate
limit for requests missing a valid address from their configured proxy.

- [Nginx proxy headers](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_set_header)
- [Nginx Real IP module](https://nginx.org/en/docs/http/ngx_http_realip_module.html#set_real_ip_from)
