# Reverse Proxy Guide

This document explains secure HTTPS/WSS access from mobile controller to MandatCLI Agent.

## Option A: Cloudflare Tunnel

1. Install cloudflared on the server.
2. Authenticate and create tunnel:
   - `cloudflared tunnel login`
  - `cloudflared tunnel create mandatcli-agent`
3. Route tunnel DNS to your domain.
4. Configure ingress to `http://localhost:8787`.
5. Run tunnel as service.

Result: external HTTPS/WSS with no public inbound port opening.

## Option B: Nginx + Let's Encrypt

### Nginx config snippet

```nginx
server {
    listen 443 ssl;
    server_name mandatcli.example.com;

    ssl_certificate /etc/letsencrypt/live/mandatcli.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mandatcli.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8787;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

### TLS setup

- Use certbot to issue certificate:
  - `sudo certbot --nginx -d mandatcli.example.com`

### Security notes

- Keep Agent bound to localhost when behind reverse proxy.
- Enforce strong bearer token.
- Use HTTPS/WSS only.
