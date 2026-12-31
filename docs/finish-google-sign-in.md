# Вход через Google

Сайт: https://kuratnika-sys.github.io/my-own-way/

Подключённые инструменты не поддерживают создание OAuth-клиента в Google Cloud или изменение Auth-провайдера Supabase. Эти настройки нужно сохранить в своих кабинетах. Client Secret вводите только в Supabase.

1. Откройте https://console.cloud.google.com/auth/overview и выберите либо создайте проект `My Own Way`. Платёжные данные для этой настройки не нужны.
2. В Google Auth Platform заполните **Branding**: название приложения `My Own Way`, контактный email.
3. В **Audience** выберите **External**. Для первой проверки добавьте свой Google email в **Test users**. Чтобы входить могли другие люди, переведите приложение в **In production** после настройки. В режиме Testing входят только добавленные тестовые пользователи.
4. В **Data Access** оставьте только `openid`, email и profile.
5. В **Clients → Create client** выберите **Web application** и укажите:
   - **Authorized JavaScript origins:** `https://kuratnika-sys.github.io`
   - **Authorized redirect URIs:** `https://rvwdzzwbjvxybrezeloj.supabase.co/auth/v1/callback`
6. Скопируйте **Client ID** и **Client Secret** в https://supabase.com/dashboard/project/rvwdzzwbjvxybrezeloj/auth/providers → **Google**. Включите провайдер и нажмите **Save**.
7. В https://supabase.com/dashboard/project/rvwdzzwbjvxybrezeloj/auth/url-configuration проверьте **Site URL** и **Redirect URLs**: оба должны содержать `https://kuratnika-sys.github.io/my-own-way/`.
8. На сайте нажмите **Continue with Google**, выберите свой аккаунт и подтвердите вход.

Каждый аккаунт получает собственный дневник. Существующие записи не удаляются; аккаунты вручную по совпадению email не объединяются.

Официальная инструкция: https://supabase.com/docs/guides/auth/social-sign-in/auth-google
