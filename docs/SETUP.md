# Local setup and email

## Run with Java

The compiled package needs Java 21. Run `java -version` in a terminal to check it. A [Temurin 21 JDK](https://adoptium.net/temurin/releases/?version=21) works for both the compiled package and a source build. Extract all files together before launching.

Windows users can double-click `Start-AABJORA.cmd`. On macOS and Linux, use `bash start-aabjora.sh`. Or run `java -jar AABJORA.jar` from the extracted release directory. Visit [http://localhost:8080/](http://localhost:8080/) using the same host name throughout the session.

The app binds to the loopback address. No public host is created. The default embedded H2 database lives inside `.local`. The starter catalogue and the first administrator are created once per database. A random signing key is used at startup unless `JWT_SECRET` is set. Without a persistent key, sign in again after restarting.

## Connect an existing MySQL 8.4 server using Workbench

Workbench is a database client. Start MySQL Server first. For a fresh, dedicated database, open a local administrator connection in Workbench and run the following once. Skip creation if you already have an AABJORA schema and a dedicated account with appropriate access.

```sql
CREATE DATABASE aabjora CHARACTER SET utf8mb4;
CREATE USER 'aabjora_app'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES, INDEX
ON aabjora.* TO 'aabjora_app'@'localhost';
```

Save the generated password shown in the Workbench results privately. Do not use your MySQL administrator password for the application.

Create the folder `.local` beside the launcher. Copy `settings.properties.example` into that folder and rename the copy to `settings.properties`. In the copy, uncomment and fill the following lines.

```properties
DB_URL=jdbc:mysql://127.0.0.1:3306/aabjora?connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true
DB_USER=aabjora_app
DB_PASSWORD=replace-with-your-dedicated-database-password
```

Java properties use a backslash as an escape character. If the password contains a backslash, write it twice in this file or supply the value through an environment variable instead. If you will switch between embedded and MySQL databases, store the original administrator credentials safely first. The new database has its own administrator.

Restart the launcher. In Workbench run the following queries after opening the site.

```sql
USE aabjora;
SHOW TABLES;
SELECT kind, COUNT(*) AS total FROM opportunities WHERE archived = FALSE GROUP BY kind;
SELECT stage, COUNT(*) AS total FROM applications GROUP BY stage;
```

Switching databases starts a separate dataset. It does not migrate or delete embedded records. See [MySQL account creation](https://dev.mysql.com/doc/refman/8.4/en/create-user.html).

## Start the source with Docker Compose

From the GitHub source folder, copy `.env.example` to `.env`. Set separate, long random database and admin passwords. The admin password needs letters and numbers. Use a single-quoted string for values containing dollar signs. Start Docker Desktop and run `docker compose up --build`. Allow the first build time to download dependencies.

The portal is available on localhost port 8080. Workbench can connect to the Compose database at `127.0.0.1` on port `3307` using `portal`, database `aabjora`, and the database password from `.env`. The app container uses the internal port 3306. Run `docker compose exec app ls .local/outbox` to list local email files. Keep the named volumes to retain data.

## Admin, notifications and reset links

For the native launcher, the initial administrator email defaults to `admin@aabjora.test`. Its random password appears in `.local/admin.txt` on the first run. Move the password to private storage and delete the local text copy once you have it. To choose a real admin address, configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` before initializing a new database. These options do not overwrite existing users.

In-app notifications are stored with application changes. Outgoing confirmation, status, reminder and password-reset emails default to local text files. This supports an offline demonstration. The sender uses the registered account address and does not accept an arbitrary recipient from the application form.

For delivery to personal mailboxes, add the following settings privately to `.local/settings.properties` or the Compose `.env`. Replace the sample values with credentials issued for your sender.

```properties
SMTP_HOST=smtp.example.org
SMTP_PORT=587
SMTP_USER=sender@example.org
SMTP_PASSWORD=replace-with-provider-app-password
SMTP_FROM=sender@example.org
```

The default mail connection requires authenticated STARTTLS. Restart after changing the settings. For a controlled test, use an address you own. Reset links point to the local app. Open them on the computer running AABJORA. They expire after 30 minutes and can be used once. Never forward a password reset message.

The reminder task runs shortly after startup and hourly while the server is running. Saved, unapplied roles with known dates get an opening reminder and a reminder within three days of closing. In-app notices remain even if sending email fails. SMTP failures are logged without message bodies and are not automatically retried.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Chrome shows connection refused | Keep the Java terminal open and wait for the server to start. Use the address printed by the launcher. |
| Port 8080 is busy | Stop the earlier instance you started, or set both `PORT=8081` and `APP_URL=http://localhost:8081` and open the new address manually. |
| Admin file absent | Check whether an admin password was supplied at initialization. For a forgotten password use the reset flow and inspect the local outbox or configured email. |
| MySQL access denied | Verify the server port, local account and grants. Use the same details in Workbench to test connectivity. |
| Email not received | Check the local outbox if SMTP is disabled. Otherwise check the sender address, application password, STARTTLS and server logs. |
| Jobicy unavailable | Existing entries remain usable. Retry after the indicated delay. |
