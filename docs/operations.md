# Настройка, выпуск и восстановление

## Локальная среда

Команды чистого старта, таблица файлов и порты приведены в README. `db:start` создаёт отдельную Docker-сеть с параметром привязки к loopback, поднимает компоненты локального TaskManager и не печатает административные ключи. Для общего компьютера или недоверенной сети проверьте фактический вывод `docker port supabase_kong_listok-planner-v1`, а также порты базы и Mailpit. На проверенном Docker Desktop опубликованные порты перечислялись как wildcard, несмотря на настройку сети. Используйте локальный межсетевой экран или изолированный runner. После работы `npm run db:stop` сохраняет том базы. [Локальная разработка Supabase](https://supabase.com/docs/guides/local-development)

## Настройка целевого Supabase и Vercel

1. Выберите выделенные проекты Supabase для production и тестов. Для миграции нужен PostgreSQL 15 или новее с поддержкой `ON DELETE SET NULL (project_id)`. Локальные проверки идут на PostgreSQL 17. До записи в существующую базу сверьте её схему, историю миграций и резервную копию.
2. Установите зависимости. Войдите в Supabase CLI через `npx supabase login`. Укажите проверенный идентификатор целевого проекта вместо `PROJECT_REF` в командах ниже. В CLI версии 3.5 локальная база выбрана по умолчанию, удалённая задаётся явно. Сначала изучите план.
3. В Supabase Auth включите email/password и подтверждение почты. Задайте минимальную длину пароля 10. Укажите production HTTPS-origin как Site URL. В разрешённые редиректы добавьте точный адрес этого origin с путём `/auth/confirm`. Для Preview используйте отдельное тестовое окружение с его точным адресом.
4. В настройках SMTP проекта включите **Enable custom SMTP**. В **Sender email** укажите разрешённый почтовым провайдером адрес отправителя, в **Sender name** — `TaskManager`. Заполните **Host**, **Port**, **Username** и **Password** значениями из настроек исходящей почты провайдера. Если провайдер выдаёт отдельный SMTP-пароль или пароль приложения, используйте его. Нажмите **Save changes**. У провайдера подтвердите отправителя и отключите переписывание ссылок в письмах авторизации. Сверьте лимиты отправки в Supabase Auth. [Настройки SMTP проекта](https://supabase.com/dashboard/project/_/auth/smtp) · [Подключение SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Лимиты Auth](https://supabase.com/docs/guides/auth/rate-limits)
5. После сохранения SMTP в Auth → Email Templates установите содержимое `supabase/templates/confirmation.html` для Confirm signup и `supabase/templates/recovery.html` для Reset password. Оба используют RedirectTo, TokenHash и фиксированный тип. После открытия письма пользователь подтверждает действие на сайте. [Письма](https://supabase.com/docs/guides/auth/auth-email-templates) · [Разрешённые адреса](https://supabase.com/docs/guides/auth/redirect-urls)
6. Импортируйте GitHub-репозиторий в Vercel. Корень проекта — корень репозитория, Framework Preset — Next.js, Node.js 24.x, установка `npm ci`, сборка `npm run build`, каталог вывода определяется фреймворком. Production-ветка — main. [Next.js на Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs)
7. До сборки заполните перечисленные ниже переменные в соответствующем Vercel environment. После смены значений запустите новую сборку. Административные ключи, пароль базы и SMTP-пароль в приложение не передаются.
8. Сверьте условия проекта с оплатой и лимитами аккаунтов. Vercel Hobby предназначен для личных некоммерческих проектов, у Supabase Free есть лимиты и приостановка неактивных проектов. Выбор тарифа и расходов остаётся за владельцем. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Планы Supabase](https://supabase.com/pricing)

```sh
npx supabase migration list --remote=PROJECT_REF
npx supabase db push --remote=PROJECT_REF --dry-run
npx supabase db push --remote=PROJECT_REF
npx supabase migration list --remote=PROJECT_REF
```

| Переменная                             | Значение                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | HTTPS URL Data API целевого Supabase.                                                       |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key проекта. Для старого проекта допустим публичный JWT роли anon.              |
| `APP_URL`                              | Канонический HTTPS-origin приложения без пути. Локально используется http://127.0.0.1:3000. |

### Проверка опубликованной версии

Отдельно проверьте схему целевого проекта: на projects, tasks, legacy_imports и notification_preferences включена RLS, права authenticated соответствуют политикам из миграций, связь задач с проектами включает user_id. Для проверки используйте системные представления `pg_policies`, `pg_class.relrowsecurity` и `pg_constraint`. В чистом тестовом проекте повторите сценарии двух владельцев. Автоматический набор E2E в этом репозитории намеренно запускается только на локальном одноразовом стенде.

С разрешённого адреса **вне команды проекта** зарегистрируйтесь по публичному URL, получите письмо, подтвердите адрес и войдите. Создайте проект и задачу, обновите страницу и войдите во втором профиле. Проверьте выход и полное восстановление пароля по доставленному письму. Зафиксируйте адрес, дату и результат без почтовых адресов, паролей и ссылок из писем. [Проверки перед выпуском Supabase](https://supabase.com/docs/guides/deployment/going-into-prod)

## Экспорт списка из первой версии

Откройте прежний сайт в том же браузере, профиле и по тому же адресу. Кнопка **«Скачать JSON»** сохраняет копию исходных идентификаторов, текстов и отметок выполнения из `test-todolist.tasks.v1`.

Ранее перенесённые задачи доступны в разделе «Задачи» соответствующего аккаунта. Серверный API совместимости продолжает принимать массивы записей с полями `id`, `text` и `completed` пачками до 100 записей. Сопоставление по владельцу и исходному идентификатору защищает от дублирования при повторе.

Для запуска совместимой старой версии из текущего клона скопируйте `index.html`, `app.js` и `styles.css` в отдельный пустой каталог. Запустите в нём `python -m http.server 8765 --bind 127.0.0.1`. Это увидит старый локальный список только при совпадении origin. Копию исходников на момент предыдущего задания можно получить командой `git worktree add --detach ../listok-original cbbc57c`. [Старый сайт на прежнем адресе](https://tg-oshiete.github.io/test-todolist/)

## Резервная копия и восстановление

Команда сохраняет аккаунты email/password, их идентичности и четыре таблицы приложения, включая прежние настройки уведомлений. Миграции и шаблоны хранятся в Git. После восстановления пользователи войдут заново. Архив содержит личные задачи и хеши паролей. Храните его зашифрованным вне репозитория. До выполнения команды перейдите в приватный каталог копий. Укажите новый файл с датой вместо `listok-private.dump`. Копирование из контейнера сохраняет бинарный формат в PowerShell и Bash.

```sh
docker exec supabase_db_listok-planner-v1 pg_dump -U postgres -d postgres -Fc -f /tmp/listok-private.dump --data-only --no-owner --no-acl --table=auth.users --table=auth.identities --table=public.projects --table=public.tasks --table=public.legacy_imports --table=public.notification_preferences
docker cp supabase_db_listok-planner-v1:/tmp/listok-private.dump listok-private.dump
docker exec supabase_db_listok-planner-v1 rm /tmp/listok-private.dump
```

Восстанавливайте сначала на **отдельном пустом стенде** с теми же версиями Auth/PostgreSQL и применёнными миграциями. Укажите имя его контейнера вместо `RESTORE_DB_CONTAINER`. После копирования архив читается внутри этого контейнера, поэтому команда работает в PowerShell и Bash. Выполняйте запись только после проверки имени контейнера и отсутствия аккаунтов и задач в цели.

```sh
docker cp listok-private.dump RESTORE_DB_CONTAINER:/tmp/listok-private.dump
docker exec RESTORE_DB_CONTAINER pg_restore -U postgres -d postgres --data-only --single-transaction --exit-on-error --no-owner --no-acl /tmp/listok-private.dump
docker exec RESTORE_DB_CONTAINER rm /tmp/listok-private.dump
```

Сверьте количество строк в шести таблицах, войдите с разрешённым тестовым аккаунтом, проверьте связь задачи с проектом и повтор импорта. Локальная репетиция прошла на двух отдельных Docker-стендах с подтверждёнными тестовыми аккаунтами. Для hosted Supabase используйте доступные на выбранном тарифе копии или официальный процесс CLI, отдельно сохраните конфигурацию Auth, SMTP, redirect URL и секреты в менеджере секретов. Проверьте восстановление в отдельном целевом проекте до объявления резервирования готовым. [Копии Supabase](https://supabase.com/docs/guides/platform/backups) · [Перенос и восстановление через CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
