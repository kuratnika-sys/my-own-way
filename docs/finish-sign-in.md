# Текущий способ входа — Google

Следуйте [инструкции Google](finish-google-sign-in.md). Ниже сохранена история первоначальной настройки GitHub; основной интерфейс теперь использует Google.

# Finish GitHub sign-in

The website is published at https://kuratnika-sys.github.io/my-own-way/ . Its separate Free Supabase project is `rvwdzzwbjvxybrezeloj` (`my-own-way`). GitHub OAuth requires the account owner's dashboard steps below; connected tools cannot register this OAuth app or change the provider configuration.

1. Create a GitHub OAuth App at https://github.com/settings/applications/new .
   - Application name: `My Own Way`
   - Homepage URL: `https://kuratnika-sys.github.io/my-own-way/`
   - Authorization callback URL: `https://rvwdzzwbjvxybrezeloj.supabase.co/auth/v1/callback`
2. Generate the OAuth Client Secret. In the new Supabase project's **Authentication → Sign In / Providers → GitHub**, enable GitHub and paste the **Client ID** and **Client Secret**, then save. Enter the secret only in Supabase; never add it to the repository or chat.
3. In **Authentication → URL Configuration**, set the Site URL to `https://kuratnika-sys.github.io/my-own-way/` and add that same URL to Redirect URLs. For local sign-in, optionally add `http://127.0.0.1:4317/` and `http://127.0.0.1:4318/`.
4. Open the published site and choose **Continue with GitHub**. Each verified GitHub account automatically receives its own private diary on first sign-in. Existing records remain private to their owner. No administrative approval is needed; sharing exposes only the diary explicitly shared by its owner.

Provider dashboard: https://supabase.com/dashboard/project/rvwdzzwbjvxybrezeloj/auth/providers

Redirect configuration: https://supabase.com/dashboard/project/rvwdzzwbjvxybrezeloj/auth/url-configuration

Local demo data stays in the local browser and is not automatically uploaded to this account. Export it from the local site's account settings if you want to preserve it.
