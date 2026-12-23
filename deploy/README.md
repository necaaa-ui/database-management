# NEC CRM production SSO

The college frontend lives at /database-management and the active public Express prefix is /dbms. Keep the existing /dbms proxy. The optional crm-api.conf below is only for adding a legacy alias.

1. Set VAAVE_REDIRECT_URL=https://necalumni.nec.edu.in/dbms/dashboard/sso and FRONTEND_URL=https://necalumni.nec.edu.in/database-management on the backend.
2. Build the frontend with VITE_APP_BASE_PATH=/database-management and VITE_API_URL=/dbms. Deploy the new frontend dist and restart the updated backend.
3. Copy the url field from https://necalumni.nec.edu.in/dbms/dashboard/sso-url into the Vaave button. Confirm the callback is registered with Vaave. The updated frontend also forwards legacy callback tokens to /dbms if Apache still serves the SPA there.
4. Test from an active CRM account. Expect /dbms/dashboard/sso to set crm_session and redirect to the role dashboard. Then /dbms/auth/me should return 200 JSON. A request without a session should return 401.

## Optional legacy API alias


On the CRM server, check the Node listener first. Both requests should return JSON.

```sh
curl -i http://127.0.0.1:5000/database-management/api/health
curl -i http://127.0.0.1:5000/database-management/api/dashboard/sso-url
sudo apache2ctl -S
```

If the listener differs, update both upstream URLs in crm-api.conf. If Node is down, check its service and MongoDB connection before proceeding.

Back up the active necalumni.nec.edu.in TLS virtual host. Enable the modules with `sudo a2enmod proxy proxy_http headers`. Copy crm-api.conf to /etc/apache2/crm-api.conf and add `Include /etc/apache2/crm-api.conf` inside that virtual host before broader proxy rules. Replace any conflicting API mapping. Keep the existing frontend mapping. Add this condition to each SPA catch-all RewriteRule, before its other conditions, including in .htaccess if applicable.

```apache
RewriteCond %{REQUEST_URI} !^/database-management/api/
```

Run `sudo apache2ctl configtest && sudo systemctl reload apache2`. To roll back, restore the backed-up configuration and repeat the test and reload.

Check the public routes without cookies or redirects.

```sh
base=https://necalumni.nec.edu.in/database-management/api
for path in health dashboard/sso-url auth/me dashboard/sso; do
  curl -sS -o /dev/null -w "$path %{http_code} %{content_type}\n" "$base/$path"
done
```

Expect 200 JSON, 200 JSON, 401 JSON and 302 respectively. Then use the original portal button with an active CRM account. In browser Network with Preserve log enabled, confirm the callback sets crm_session and redirects to the role dashboard, then auth/me returns 200 JSON. Avoid sharing token URLs, cookies or raw network exports. If the callback never appears, check the button target and registered redirect domain with Vaave.
