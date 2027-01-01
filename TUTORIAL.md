# CI/CD for Beginners: From `git init` to Automatic Deployment

In this tutorial you build a tiny website and a pipeline that checks it and deploys it to a server every time you push. You start with one HTML file, then add TypeScript, then PHP, and see what has to change in the pipeline each time.

Type every step yourself. Each code change is its own commit, so at the end your Git history tells the whole story.

## Contents

| Part | Step | What you do | Commit? |
|---|---|---|---|
| **A. Git basics** | [1](#step-1-create-the-repository) | Create the repository | Commit 1 |
| | [2](#step-2-push-to-github-and-create-the-dev-branch) | Push to GitHub, create the `dev` branch | |
| | [3](#step-3-add-an-html-page) | Add an HTML page | Commit 2 |
| **B. CI** | [4](#step-4-add-automatic-checks-with-github-actions) | Add automatic checks | Commit 3 |
| | [5](#step-5-break-it-on-purpose) | Break it on purpose | Practice branch |
| **C. The server** | [6](#step-6-connect-to-the-vm-with-ssh) | Connect to the VM with SSH | |
| | [7](#step-7-prepare-the-server) | Prepare the server | |
| | [8](#step-8-deploy-by-hand-once) | Deploy by hand, once | |
| **D. CD** | [9](#step-9-give-github-access-to-the-server) | Give GitHub access to the server | |
| | [10](#step-10-deploy-automatically) | Deploy automatically | Commit 4 |
| | [11](#step-11-run-the-full-life-cycle) | Run the full life cycle, then roll back | Commits 5 and 6 |
| **E. TypeScript** | [12](#step-12-add-typescript) | Add TypeScript code | Commit 7 |
| | [13](#step-13-add-the-typescript-build-to-ci) | Add the build to `ci.yml` | Commit 8 |
| **F. PHP** | [14](#step-14-prepare-the-server-for-php) | Prepare the server for PHP | |
| | [15](#step-15-add-php-code) | Add PHP code | Commit 9 |
| | [16](#step-16-add-the-php-checks-to-ci) | Add PHP checks to `ci.yml` | Commit 10 |
| **G. Release** | [17](#step-17-merge-dev-into-main) | Merge `dev` into `main` | Merge commit |

Stuck? Go to [Troubleshooting](#troubleshooting).

## The big picture

- **CI (Continuous Integration):** every time you push, a machine checks your code automatically.
- **CD (Continuous Deployment):** if the checks pass, a machine puts your code on the server automatically.

```text
 Your PC                 GitHub                                Dev server (VM)
┌──────────┐  git push  ┌─────────────────────────────┐  SSH  ┌───────────────┐
│ edit     │ ─────────► │ 1. check job: is it OK?     │       │ nginx serves  │
│ commit   │            │ 2. deploy job: only if OK   │ ────► │ the website   │
└──────────┘            └─────────────────────────────┘       └───────────────┘
```

Words you will see often:

| Word | Meaning |
|---|---|
| **Workflow** | A YAML file in `.github/workflows/` that tells GitHub what to run. Ours is `ci.yml`. |
| **Job** | A group of steps that run on one machine. |
| **Step** | One command, or one ready-made action. |
| **Runner** | The temporary machine that runs a job. Each job gets a new, empty one. |
| **Secret** | A private value, such as an SSH key, that GitHub stores encrypted. |

## Before you start

**On your PC** you need:

- A terminal with `git`, `ssh`, `rsync` and `curl`. On Windows, use WSL (Ubuntu).
- Node.js 24 and PHP 8.3 or newer. You need Node.js from step 12 and PHP from step 15.
- A GitHub account with your SSH key added. Test it with `ssh -T git@github.com`. It should greet you by username. If it doesn't, follow [GitHub's SSH guide](https://docs.github.com/en/authentication/connecting-to-github-with-ssh).

**A server (VM)** with:

- Ubuntu 24.04, and a user you can log in with. This tutorial calls that user `ubuntu`. If it can't run `sudo`, that's fine: step 7 has a path for you.
- The SSH port (normally 22) and port 80 (HTTP) reachable **from the internet**. If you use HTTPS, port 443 too.

> **Important:** GitHub's runners are on the internet, so they can't reach a VM that only exists on your laptop or office network. If your VM has a private address such as `192.168.x.x` or `10.x.x.x`, steps 1 to 9 can still work from your PC, but the automatic deployment in step 10 will time out. Ask your team for a VM with a public IP address.

**Replace these placeholders** whenever you see them:

| Placeholder | Replace with | Example |
|---|---|---|
| `YOUR_USERNAME` | Your GitHub username | `octocat` |
| `SERVER_IP` | The public IP address of your VM | `203.0.113.10` |
| `SSH_PORT` | The SSH port of your VM. It is `22` unless your team changed it. | `22` |
| `SITE_URL` | The address of the website, with no `/` at the end: your domain, or `http://SERVER_IP` if you have none | `https://dev.example.com` |
| `DEPLOY_PATH` | The website's folder on the server, with no `/` at the end | `/var/www/ci-cd-tutorial` |
| `ubuntu` | The user you log in to the VM with, if it has another name | `ubuntu` |

Commands marked **💻 On your PC** run in your own terminal. Commands marked **🖥️ On the server** run after you have connected with SSH. Check which one you are in before you press Enter.

---

# Part A: Git basics

## Step 1: Create the repository

**Goal:** a Git repository with a first commit.

**💻 On your PC:**

```bash
mkdir ci-cd-tutorial
cd ci-cd-tutorial
git init -b main
```

`git init` turns the folder into a Git repository. `-b main` names the first branch `main`.

Create a README.

**File: `README.md`**

```markdown
# CI/CD Tutorial

A small website that is checked and deployed automatically.
```

Commit it:

```bash
git add README.md
git commit -m "docs: add project README" \
  -m "Start the repository with a short description, so that anyone who opens it knows what the project is for."
```

The first `-m` is the title and the second is the description. The title says **what** changed, and the description says **why**. The word at the start shows the type of change: `docs`, `feat` (a feature), `ci` (the pipeline), or `fix`.

**Check:** `git log` shows one commit, with its title and description.

## Step 2: Push to GitHub and create the `dev` branch

**Goal:** your code is on GitHub, with two branches.

1. On GitHub, click **New repository**.
2. Name it `ci-cd-tutorial`.
3. Leave it empty. Don't add a README, `.gitignore` or license.
4. Click **Create repository**.

**💻 On your PC:**

```bash
git remote add origin git@github.com:YOUR_USERNAME/ci-cd-tutorial.git
git push -u origin main

git switch -c dev
git push -u origin dev
```

- `git remote add origin` tells Git where the GitHub copy lives.
- `git switch -c dev` creates a branch called `dev` and moves you to it.
- `-u` links your local branch to the one on GitHub. Next time, `git push` is enough.

What each branch is for:

| Branch | Purpose |
|---|---|
| `dev` | Daily work. Every push is deployed to the dev server. |
| `main` | Stable code that has already been tested on `dev`. |

**Check:** the branch menu on GitHub shows `main` and `dev`. On your PC, `git branch` shows `* dev`.

## Step 3: Add an HTML page

**Goal:** a web page in the repository.

Put it in a folder called `public`. Only this folder will go to the server, so files like the README stay private to the repository.

```bash
mkdir public
```

**File: `public/index.html`**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>CI/CD Tutorial</title>
  </head>
  <body>
    <h1>Hello, CI/CD!</h1>
    <p>This page will be deployed automatically.</p>
  </body>
</html>
```

Open the file in your browser to see it. Then commit and push:

```bash
git add public/index.html
git commit -m "feat: add home page" \
  -m "Add a basic HTML page to deploy. It lives in public/ because only that folder will be copied to the server."
git push
```

**Check:** on GitHub, the `dev` branch has the `public` folder and `main` does not.

---

# Part B: Continuous Integration

## Step 4: Add automatic checks with GitHub Actions

**Goal:** GitHub checks your HTML on every push.

```bash
mkdir -p .github/workflows
```

The folder name must be exactly `.github/workflows`, or GitHub won't find the file.

**File: `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  push:
    branches: [dev]
  pull_request:
    branches: [dev, main]

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - name: Get the code
        uses: actions/checkout@v7

      - name: Check that the home page exists
        run: test -f public/index.html

      - name: Check the HTML
        run: npx --yes htmlhint@1 "public/**/*.html"
```

> YAML uses spaces to show what belongs to what. Use two spaces per level and never tabs.

What it means:

| Part | Meaning |
|---|---|
| `on: push` | Run when someone pushes to `dev`. |
| `on: pull_request` | Run when someone opens or updates a pull request into `dev` or `main`. |
| `permissions` | The workflow may read the code but not change the repository. |
| `runs-on` | Use a fresh Ubuntu machine from GitHub. |
| `uses` | Run a ready-made action. `checkout` downloads your code, because the runner starts empty. |
| `run` | Run a normal terminal command. |

A step fails if its command fails, and then the job stops and turns red.

Run the HTML check on your PC first. This needs Node.js. If you don't have it yet, skip this command and let GitHub run the check.

```bash
npx --yes htmlhint@1 "public/**/*.html"
```

Commit and push:

```bash
git add .github/workflows/ci.yml
git commit -m "ci: check HTML on every push" \
  -m "Run HTMLHint and confirm the home page exists on pushes to dev and on pull requests, so that mistakes are found before they reach a server."
git push
```

**Check:** open the **Actions** tab on GitHub and click the newest run. All steps should be green. Open each step and read its output.

## Step 5: Break it on purpose

**Goal:** see a check fail, and learn how a pull request protects `dev`.

Create a practice branch:

```bash
git switch -c practice/broken-html
```

In `public/index.html`, delete the closing `</h1>` tag so the line becomes:

```text
    <h1>Hello, CI/CD!
```

```bash
git add public/index.html
git commit -m "test: break the HTML on purpose" \
  -m "Remove the closing h1 tag to see how CI reports a mistake. This branch will not be merged."
git push -u origin practice/broken-html
```

On GitHub, open a pull request **from** `practice/broken-html` **into** `dev`.

**Check:** the pull request shows a red ✗. Click **Details** and find the message that says a tag must be paired. This is what CI is for: it found the mistake before it reached `dev`.

Close the pull request without merging, then clean up:

```bash
git switch dev
git push origin --delete practice/broken-html
git branch -D practice/broken-html
```

---

# Part C: The server

## Step 6: Connect to the VM with SSH

**Goal:** log in to the server from your PC.

SSH uses a pair of keys. The **private key** stays with whoever is logging in. The **public key** (the `.pub` file) goes on the server. Never share a private key and never commit one.

**💻 On your PC**, check whether you already have a key:

```bash
ls ~/.ssh/id_ed25519.pub
```

If it says "No such file", create one:

```bash
ssh-keygen -t ed25519
```

Press Enter to accept the file location, then choose a passphrase.

Copy your public key to the server. Use the option that fits your VM:

- **You have a password for the VM:** `ssh-copy-id -p SSH_PORT ubuntu@SERVER_IP`
- **Your cloud provider gave you a `.pem` key file:** skip this. Run `chmod 600 your-key.pem` once, then add `-i your-key.pem` after `ssh` whenever you log in as `ubuntu`.
- **You have neither:** send your `.pub` file to the person who manages the VM, and ask them to add it.

Connect:

```bash
ssh -p SSH_PORT ubuntu@SERVER_IP
```

The first time, SSH asks if you trust the server. Type `yes`.

**Check:** the prompt changes to something like `ubuntu@my-server:~$`. Try these on the server, then leave:

```bash
whoami
lsb_release -d
exit
```

## Step 7: Prepare the server

**Goal:** a web server, and a separate user for deployments.

You do this once per server, so there is nothing to commit.

**First, choose your path:**

| Your server | Path |
|---|---|
| A new, empty VM, and you can run `sudo` | **Path A:** do 7.1 to 7.4. |
| The website, domain and HTTPS are already set up, or `sudo` doesn't work for you | **Path B:** do only the section below, then go to step 8. |

> **Not sure?** Open `SITE_URL` in your browser. If you see a website that isn't yours, **stop and ask the person who manages the server.** Path A changes the web server for everyone who uses it, and `rsync --delete` in step 8 erases whatever is in the destination folder.

### Path B: The server is already set up

Ask the person who manages the server for the site's web root (its folder on the server). That is your `DEPLOY_PATH`.

Your login user does the deployments, so **wherever this tutorial says `deployer`, use your own username instead.**

Create a separate key for the pipeline, and add it to your user. If it ever leaks, you can remove it without losing your own access.

**💻 On your PC:**

```bash
ssh-keygen -t ed25519 -f ~/.ssh/ci_cd_deploy -N "" -C "github-actions-deploy"
cat ~/.ssh/ci_cd_deploy.pub
```

**🖥️ On the server**, logged in as your own user, paste the line that `cat` printed and keep the quotes:

```bash
echo "PASTE_PUBLIC_KEY_HERE" >> ~/.ssh/authorized_keys
```

Use `>>`, not `>`. A single `>` would erase your own key and lock you out. If the server has a control panel, add the key there instead, because the panel may overwrite this file.

**Check:** these commands, run on your PC, print your username and the files in the web root:

```bash
ssh -p SSH_PORT -i ~/.ssh/ci_cd_deploy ubuntu@SERVER_IP whoami
ssh -p SSH_PORT -i ~/.ssh/ci_cd_deploy ubuntu@SERVER_IP ls -la DEPLOY_PATH
```

If the folder contains files you don't recognise, ask before you continue. Step 8 deletes them.

Now go to [step 8](#step-8-deploy-by-hand-once).

### 7.1 Install nginx (Path A)

nginx is the program that sends your page to visitors.

**💻 On your PC**, run `ssh -p SSH_PORT ubuntu@SERVER_IP`. Then **🖥️ on the server:**

```bash
sudo apt update
sudo apt install -y nginx rsync
```

**Check:** open `http://SERVER_IP` in your browser. You should see "Welcome to nginx!". If it doesn't load, port 80 is probably blocked. Open it in your cloud provider's firewall (often called a "security group").

### 7.2 Create the `deployer` user

The pipeline should not log in as a user with `sudo`. If its key leaked, an attacker would control the whole server. The `deployer` user can only change the website folder.

**🖥️ On the server:**

```bash
sudo adduser --disabled-password --gecos "" deployer
sudo mkdir -p /var/www/ci-cd-tutorial
sudo chown deployer:deployer /var/www/ci-cd-tutorial
```

`--disabled-password` means this user can only log in with an SSH key.

### 7.3 Tell nginx about the website

**🖥️ On the server**, copy the whole block, from `sudo tee` to the last `EOF`:

```bash
sudo tee /etc/nginx/sites-available/ci-cd-tutorial > /dev/null <<'EOF'
server {
    listen 80 default_server;
    server_name _;

    root /var/www/ci-cd-tutorial;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
EOF
```

Turn this site on, turn the default site off, test the configuration, and reload:

```bash
sudo ln -s /etc/nginx/sites-available/ci-cd-tutorial /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Always run `nginx -t` before reloading. It finds mistakes before they can affect the live site.

**Check:** `SITE_URL` now shows **403 Forbidden**. That is correct, because the folder is still empty.

### 7.4 Create the deploy key

The pipeline gets its own key. If it ever leaks, you can remove it without locking yourself out.

**💻 On your PC** (type `exit` first if you are still on the server):

```bash
ssh-keygen -t ed25519 -f ~/.ssh/ci_cd_deploy -N "" -C "github-actions-deploy"
cat ~/.ssh/ci_cd_deploy.pub
```

`-N ""` means no passphrase, because nobody is there to type one when the pipeline runs. Copy the line that `cat` prints.

**🖥️ On the server**, paste that line in place of `PASTE_PUBLIC_KEY_HERE`, and keep the quotes:

```bash
sudo mkdir -p /home/deployer/.ssh
echo "PASTE_PUBLIC_KEY_HERE" | sudo tee /home/deployer/.ssh/authorized_keys
sudo chown -R deployer:deployer /home/deployer/.ssh
sudo chmod 700 /home/deployer/.ssh
sudo chmod 600 /home/deployer/.ssh/authorized_keys
```

**Check**, **💻 on your PC**:

```bash
ssh -p SSH_PORT -i ~/.ssh/ci_cd_deploy deployer@SERVER_IP whoami
```

It should print `deployer`.

## Step 8: Deploy by hand, once

**Goal:** understand exactly what the pipeline will do for you.

**💻 On your PC**, in the project folder:

```bash
rsync -avz --delete -e "ssh -p SSH_PORT -i ~/.ssh/ci_cd_deploy" public/ deployer@SERVER_IP:DEPLOY_PATH/
```

| Part | Meaning |
|---|---|
| `rsync` | Copies only the files that changed. |
| `-avz` | Include subfolders (`a`), list the files (`v`), compress the transfer (`z`). |
| `--delete` | Remove files from the server that are no longer in `public/`. |
| `-e "ssh -p ... -i ..."` | Connect with SSH, using this port and the deploy key. |
| `public/` | The `/` at the end matters. It means "the contents of this folder". |

> **Be careful with `--delete`.** It empties anything else out of the destination folder. Check the destination path before you press Enter.

**Check:** `SITE_URL` shows "Hello, CI/CD!".

It works, but you would have to remember this command every time, and nothing forces you to run the checks first. Next, GitHub does both.

---

# Part D: Continuous Deployment

## Step 9: Give GitHub access to the server

**Goal:** store the connection details as GitHub secrets.

Everyone who can read the repository can read `ci.yml`, so the key must not be in it.

First, get the server's identity. Runners are new machines, so they need it to be sure that they are talking to your server and not an impostor.

**💻 On your PC:**

```bash
ssh-keyscan -p SSH_PORT -t ed25519 SERVER_IP > ~/.ssh/ci_cd_known_hosts
ssh-keygen -lf ~/.ssh/ci_cd_known_hosts
```

**🖥️ On the server:**

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

**Check:** both commands print the same `SHA256:...` text. If they differ, stop and ask for help.

On GitHub, go to **Settings → Secrets and variables → Actions → New repository secret**. Add these five:

| Secret name | Value |
|---|---|
| `DEV_SSH_HOST` | Your `SERVER_IP` |
| `DEV_SSH_PORT` | Your `SSH_PORT`, for example `22` |
| `DEV_SSH_USER` | `deployer` (Path B: your own username) |
| `DEV_SSH_KEY` | Everything that `cat ~/.ssh/ci_cd_deploy` prints, including the `BEGIN` and `END` lines |
| `DEV_SSH_KNOWN_HOSTS` | The line in `cat ~/.ssh/ci_cd_known_hosts` that contains `ssh-ed25519` |

`DEV_SSH_KEY` is the **private** key, the file without `.pub`. GitHub secrets are the only place you should ever paste it.

**Check:** the page lists all five names. GitHub never shows the values again, but you can replace them.

The website address and folder aren't passwords, so store them as **variables**. On the same page, open the **Variables** tab, click **New repository variable**, and add these two:

| Variable name | Value |
|---|---|
| `DEV_SITE_URL` | Your `SITE_URL`, for example `https://dev.example.com` |
| `DEV_DEPLOY_PATH` | Your `DEPLOY_PATH`, for example `/var/www/ci-cd-tutorial` |

## Step 10: Deploy automatically

**Goal:** a push to `dev` updates the server, but only if the checks pass.

Replace the whole file. The `check` job is the same as before, and the `deploy` job is new.

**File: `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  push:
    branches: [dev]
  pull_request:
    branches: [dev, main]

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - name: Get the code
        uses: actions/checkout@v7

      - name: Check that the home page exists
        run: test -f public/index.html

      - name: Check the HTML
        run: npx --yes htmlhint@1 "public/**/*.html"

  deploy:
    needs: check
    if: github.event_name == 'push' && github.ref == 'refs/heads/dev'
    runs-on: ubuntu-latest
    concurrency: deploy-dev
    env:
      SSH_HOST: ${{ secrets.DEV_SSH_HOST }}
      SSH_PORT: ${{ secrets.DEV_SSH_PORT }}
      SSH_USER: ${{ secrets.DEV_SSH_USER }}
      SITE_URL: ${{ vars.DEV_SITE_URL }}
      DEPLOY_PATH: ${{ vars.DEV_DEPLOY_PATH }}
    steps:
      - name: Get the code
        uses: actions/checkout@v7

      - name: Record which commit is being deployed
        run: echo "$GITHUB_SHA" > public/version.txt

      - name: Set up SSH
        env:
          SSH_KEY: ${{ secrets.DEV_SSH_KEY }}
          SSH_KNOWN_HOSTS: ${{ secrets.DEV_SSH_KNOWN_HOSTS }}
        run: |
          mkdir -p ~/.ssh
          chmod 700 ~/.ssh
          printf '%s\n' "$SSH_KEY" > ~/.ssh/id_ed25519
          chmod 600 ~/.ssh/id_ed25519
          printf '%s\n' "$SSH_KNOWN_HOSTS" > ~/.ssh/known_hosts

      - name: Copy the files to the dev server
        run: rsync -avz --delete -e "ssh -p $SSH_PORT" public/ "$SSH_USER@$SSH_HOST:${DEPLOY_PATH:?is not set}/"

      - name: Check that the new version is live
        run: |
          for attempt in $(seq 12); do
            live=$(curl --fail --silent "$SITE_URL/version.txt" || true)
            if [ "$live" = "$GITHUB_SHA" ]; then
              echo "Live version: $live"
              exit 0
            fi
            echo "Attempt $attempt: not live yet, waiting 5 seconds"
            sleep 5
          done
          echo "The new version did not go live"
          exit 1
```

What is new:

| Part | Meaning |
|---|---|
| `needs: check` | Wait for the `check` job. If it fails, don't deploy. |
| `if: ...` | Deploy only for a push to `dev`, never for a pull request. |
| `concurrency` | Run one deployment at a time, so that two pushes can't overwrite each other halfway. |
| `${{ secrets.NAME }}` | Read a secret. GitHub shows it as `***` in the logs. |
| `${{ vars.NAME }}` | Read a variable. It is not hidden. |
| Set up SSH | Put the key on the runner. You did this on your own PC in step 7. |
| `rsync` | The same command as in step 8. `:?is not set` stops it if `DEV_DEPLOY_PATH` is missing, so `--delete` can never run on the wrong folder. |
| `version.txt` | Holds the commit ID. Reading it back from the website proves that **this** commit is live. |
| `for attempt in ...` | Try for up to a minute. Some servers remember files for a short time, so the new version may not show immediately. |

Commit and push:

```bash
git add .github/workflows/ci.yml
git commit -m "ci: deploy to the dev server" \
  -m "Copy public/ to the dev server over SSH after the checks pass. Deploy only on pushes to dev, because pull requests are not reviewed yet. Compare version.txt with the commit ID to confirm that the new version is live."
git push
```

**Check:** in the **Actions** tab, `check` runs first and then `deploy`, and both are green. `SITE_URL/version.txt` shows the same ID as `git rev-parse HEAD`.

## Step 11: Run the full life cycle

**Goal:** change something, watch it go live, then undo it.

### 11.1 Ship a change

In `public/index.html`, change the heading:

```text
    <h1>Hello from my pipeline!</h1>
```

```bash
git add public/index.html
git commit -m "feat: change the home page heading" \
  -m "Update the heading to confirm that a push reaches the dev server with no manual steps."
git push
```

Watch the **Actions** tab, then refresh `SITE_URL`.

**Check:** the new heading is live, and you never logged in to the server.

### 11.2 Roll it back

Imagine the change was a mistake. Don't fix it on the server, because the next deployment would overwrite your fix. Undo it in Git:

```bash
git revert --no-edit HEAD
git push
```

`git revert` makes a **new** commit that does the opposite of the last one. Nothing is deleted, so the history shows what happened. Git writes the message for you.

**Check:** when the pipeline finishes, the page says "Hello, CI/CD!" again.

**You now have a complete life cycle:** edit → commit → push → check → deploy → verify → roll back if needed.

---

# Part E: Add TypeScript

Browsers can't run TypeScript. It must first be **compiled** (translated) into JavaScript. This is called a **build step**, and your pipeline doesn't have one yet.

## Step 12: Add TypeScript

**Goal:** working TypeScript on your PC, and a look at what goes wrong when the pipeline isn't updated.

**💻 On your PC**, in the project folder:

```bash
npm init -y
npm pkg set private=true --json
npm pkg set scripts.build="tsc"
npm pkg delete scripts.test
npm install --save-dev typescript
mkdir src
```

Now `npm run build` runs `tsc`, the TypeScript compiler.

**File: `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "lib": ["ES2022", "DOM"],
    "strict": true,
    "noEmitOnError": true,
    "rootDir": "src",
    "outDir": "public/js"
  },
  "include": ["src"]
}
```

It reads from `src/` and writes JavaScript to `public/js/`. With `noEmitOnError`, it writes nothing if it finds a mistake.

**File: `src/app.ts`**

```ts
function greet(name: string): string {
  return `Hello, ${name}! This text comes from TypeScript.`;
}

const message = document.querySelector<HTMLParagraphElement>("#message");

if (message) {
  message.textContent = greet("visitor");
}
```

**File: `.gitignore`**

```gitignore
node_modules/
public/js/
```

Don't commit these folders, because both can be recreated at any time: `node_modules/` by `npm`, and `public/js/` by the build.

Use the script in the page. Replace the whole file.

**File: `public/index.html`**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>CI/CD Tutorial</title>
    <script type="module" src="/js/app.js"></script>
  </head>
  <body>
    <h1>Hello, CI/CD!</h1>
    <p>This page will be deployed automatically.</p>
    <p id="message">Waiting for TypeScript...</p>
  </body>
</html>
```

The page loads `app.js`, the **compiled** file, not `app.ts`.

Build it and look at it:

```bash
npm run build
npx --yes http-server@14 public -p 8000 -c-1
```

**Check:** `http://localhost:8000` shows "Hello, visitor! This text comes from TypeScript." Press `Ctrl+C` to stop the server.

Commit and push:

```bash
git add .gitignore package.json package-lock.json tsconfig.json src public/index.html
git commit -m "feat: add TypeScript greeting" \
  -m "Show a greeting from TypeScript on the home page. The compiled files in public/js/ are ignored, because they are created by the build." \
  -m "The pipeline does not run the build yet, so the greeting will not work on the dev server until the next commit."
git push
```

`package-lock.json` must be committed. It records exact versions, so that the pipeline installs the same ones as you.

**Check:** the pipeline is **green**, but `SITE_URL` still says "Waiting for TypeScript...". Press `F12`, open the **Network** tab and refresh. `app.js` is **404 Not Found**.

Why? `public/js/` exists only on your PC. The runner downloaded your code from GitHub and never ran the build.

> **Lesson:** green means "the checks you wrote have passed". It doesn't mean "everything works". When the project changes, the pipeline must change too.

## Step 13: Add the TypeScript build to CI

**Goal:** the pipeline builds the JavaScript and deploys it.

There are two jobs, and each one runs on a new, empty machine. So the `check` job builds the site and uploads it as an **artifact** (a stored bundle of files), and the `deploy` job downloads it. This also means you deploy exactly the files that you checked.

Replace the whole file. New or changed parts are marked `NEW` or `CHANGED`.

**File: `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  push:
    branches: [dev]
  pull_request:
    branches: [dev, main]

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - name: Get the code
        uses: actions/checkout@v7

      - name: Check that the home page exists
        run: test -f public/index.html

      - name: Check the HTML
        run: npx --yes htmlhint@1 "public/**/*.html"

      # NEW: install Node.js and the exact packages from package-lock.json
      - name: Set up Node.js
        uses: actions/setup-node@v7
        with:
          node-version: 24

      - name: Install packages
        run: npm ci

      # NEW: compile src/ into public/js/, and fail on type mistakes
      - name: Build TypeScript
        run: npm run build

      # NEW: save the finished site for the deploy job
      - name: Save the built site
        uses: actions/upload-artifact@v7
        with:
          name: site
          path: public/
          if-no-files-found: error

  deploy:
    needs: check
    if: github.event_name == 'push' && github.ref == 'refs/heads/dev'
    runs-on: ubuntu-latest
    concurrency: deploy-dev
    env:
      SSH_HOST: ${{ secrets.DEV_SSH_HOST }}
      SSH_PORT: ${{ secrets.DEV_SSH_PORT }}
      SSH_USER: ${{ secrets.DEV_SSH_USER }}
      SITE_URL: ${{ vars.DEV_SITE_URL }}
      DEPLOY_PATH: ${{ vars.DEV_DEPLOY_PATH }}
    steps:
      # CHANGED: download the built site instead of the source code
      - name: Get the built site
        uses: actions/download-artifact@v8
        with:
          name: site
          path: public/

      - name: Record which commit is being deployed
        run: echo "$GITHUB_SHA" > public/version.txt

      - name: Set up SSH
        env:
          SSH_KEY: ${{ secrets.DEV_SSH_KEY }}
          SSH_KNOWN_HOSTS: ${{ secrets.DEV_SSH_KNOWN_HOSTS }}
        run: |
          mkdir -p ~/.ssh
          chmod 700 ~/.ssh
          printf '%s\n' "$SSH_KEY" > ~/.ssh/id_ed25519
          chmod 600 ~/.ssh/id_ed25519
          printf '%s\n' "$SSH_KNOWN_HOSTS" > ~/.ssh/known_hosts

      - name: Copy the files to the dev server
        run: rsync -avz --delete -e "ssh -p $SSH_PORT" public/ "$SSH_USER@$SSH_HOST:${DEPLOY_PATH:?is not set}/"

      - name: Check that the new version is live
        run: |
          for attempt in $(seq 12); do
            live=$(curl --fail --silent "$SITE_URL/version.txt" || true)
            if [ "$live" = "$GITHUB_SHA" ]; then
              echo "Live version: $live"
              exit 0
            fi
            echo "Attempt $attempt: not live yet, waiting 5 seconds"
            sleep 5
          done
          echo "The new version did not go live"
          exit 1

      # NEW: confirm that the compiled JavaScript is on the server
      - name: Check that the JavaScript is live
        run: curl --fail --silent --show-error --retry 12 --retry-delay 5 --retry-all-errors --output /dev/null "$SITE_URL/js/app.js"
```

The last check uses `--retry`, because a server may remember for a short time that `app.js` was missing. It tries again every 5 seconds for up to a minute.

The pipeline uses `npm ci`, not `npm install`. `npm ci` installs exactly what is in `package-lock.json` and never changes it.

```bash
git add .github/workflows/ci.yml
git commit -m "ci: build TypeScript before deploying" \
  -m "Compile TypeScript in the check job and pass the result to the deploy job as an artifact, because jobs do not share files. This fixes the missing app.js on the dev server." \
  -m "Also confirm after each deployment that app.js can be downloaded, so that this problem cannot go unnoticed again."
git push
```

**Check:** `SITE_URL` shows the TypeScript greeting. The run's **Summary** page lists an artifact called `site`.

**Try it:** change `greet("visitor")` to `greet(42)` and run `npm run build`. TypeScript reports that a number is not a string. In the pipeline, this mistake would stop the deployment. Change it back before you continue.

---

# Part F: Add PHP

PHP is different from TypeScript:

| | TypeScript | PHP |
|---|---|---|
| Needs a build? | Yes | No |
| Where does it run? | In the visitor's browser | On the server |
| What must change? | The pipeline | The **server**, and the pipeline's checks |

## Step 14: Prepare the server for PHP

**Goal:** the server can run PHP.

> **Do this before you push any PHP code.** Without this setup, nginx doesn't run `.php` files. It lets visitors **download your source code** instead.

> **On Path B?** Don't run the commands below. Ask the person who manages the server whether PHP is on for this site, and which version it uses. Then go to this step's check.

**🖥️ On the server:**

```bash
sudo apt update
sudo apt install -y php-fpm
php -v
```

PHP-FPM is the program that runs PHP code for nginx. Note the version, for example 8.3. You need it in step 16.

Replace the nginx configuration. The second `location` block is new, and sends `.php` files to PHP-FPM:

```bash
sudo tee /etc/nginx/sites-available/ci-cd-tutorial > /dev/null <<'EOF'
server {
    listen 80 default_server;
    server_name _;

    root /var/www/ci-cd-tutorial;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php-fpm.sock;
    }
}
EOF
sudo nginx -t
sudo systemctl reload nginx
```

**Check**, **💻 on your PC**:

```bash
curl -i SITE_URL/test.php
```

It should say **404 Not Found**, because that file doesn't exist. **502 Bad Gateway** means that nginx can't reach PHP-FPM. Check it on the server with `systemctl status 'php*-fpm'`.

## Step 15: Add PHP code

**Goal:** a PHP endpoint that the TypeScript code calls.

**💻 On your PC**, in the project folder:

```bash
mkdir public/api
```

**File: `public/api/hello.php`**

```php
<?php

declare(strict_types=1);

header('Content-Type: application/json');

echo json_encode([
    'message' => 'Hello from PHP!',
    'time' => date('H:i:s'),
]);
```

Call it from TypeScript. Replace the whole file.

**File: `src/app.ts`**

```ts
interface HelloResponse {
  message: string;
  time: string;
}

async function showGreeting(element: HTMLParagraphElement): Promise<void> {
  try {
    const response = await fetch("/api/hello.php");
    if (!response.ok) {
      throw new Error(`Server answered ${response.status}`);
    }
    const data = (await response.json()) as HelloResponse;
    element.textContent = `${data.message} Server time: ${data.time}`;
  } catch (error) {
    console.error(error);
    element.textContent = "Could not reach the PHP server.";
  }
}

const message = document.querySelector<HTMLParagraphElement>("#message");

if (message) {
  void showGreeting(message);
}
```

Build it and run it with PHP's built-in web server:

```bash
npm run build
php -S localhost:8000 -t public
```

**Check:** `http://localhost:8000` shows "Hello from PHP!" and a time. Press `Ctrl+C` to stop.

```bash
git add public/api/hello.php src/app.ts
git commit -m "feat: add PHP greeting endpoint" \
  -m "Add /api/hello.php, which returns a message and the server time as JSON, and show the result on the home page." \
  -m "The dev server needs PHP-FPM and the matching nginx configuration. The pipeline does not check PHP code yet."
git push
```

**Check:** `SITE_URL` shows the message from PHP.

It was deployed without changing `ci.yml`, because PHP needs no build and `rsync` copies everything in `public/`. But nothing **checked** it. If you forgot a semicolon, the broken file would go straight to the server.

## Step 16: Add the PHP checks to CI

**Goal:** broken PHP can't reach the server.

Replace the whole file. This is the final version.

**File: `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  push:
    branches: [dev]
  pull_request:
    branches: [dev, main]

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - name: Get the code
        uses: actions/checkout@v7

      - name: Check that the home page exists
        run: test -f public/index.html

      - name: Check the HTML
        run: npx --yes htmlhint@1 "public/**/*.html"

      # NEW: use the same PHP version as the server
      - name: Set up PHP
        uses: shivammathur/setup-php@v2
        with:
          php-version: "8.3"

      # NEW: look for syntax mistakes in every PHP file
      - name: Check PHP syntax
        run: find public -name "*.php" -print0 | xargs -0 -n1 php -l

      # NEW: start PHP on the runner and call the endpoint
      - name: Test the PHP endpoint
        run: |
          php -S 127.0.0.1:8000 -t public &
          sleep 2
          curl --fail --silent --show-error http://127.0.0.1:8000/api/hello.php | grep "Hello from PHP!"

      - name: Set up Node.js
        uses: actions/setup-node@v7
        with:
          node-version: 24

      - name: Install packages
        run: npm ci

      - name: Build TypeScript
        run: npm run build

      - name: Save the built site
        uses: actions/upload-artifact@v7
        with:
          name: site
          path: public/
          if-no-files-found: error

  deploy:
    needs: check
    if: github.event_name == 'push' && github.ref == 'refs/heads/dev'
    runs-on: ubuntu-latest
    concurrency: deploy-dev
    env:
      SSH_HOST: ${{ secrets.DEV_SSH_HOST }}
      SSH_PORT: ${{ secrets.DEV_SSH_PORT }}
      SSH_USER: ${{ secrets.DEV_SSH_USER }}
      SITE_URL: ${{ vars.DEV_SITE_URL }}
      DEPLOY_PATH: ${{ vars.DEV_DEPLOY_PATH }}
    steps:
      - name: Get the built site
        uses: actions/download-artifact@v8
        with:
          name: site
          path: public/

      - name: Record which commit is being deployed
        run: echo "$GITHUB_SHA" > public/version.txt

      - name: Set up SSH
        env:
          SSH_KEY: ${{ secrets.DEV_SSH_KEY }}
          SSH_KNOWN_HOSTS: ${{ secrets.DEV_SSH_KNOWN_HOSTS }}
        run: |
          mkdir -p ~/.ssh
          chmod 700 ~/.ssh
          printf '%s\n' "$SSH_KEY" > ~/.ssh/id_ed25519
          chmod 600 ~/.ssh/id_ed25519
          printf '%s\n' "$SSH_KNOWN_HOSTS" > ~/.ssh/known_hosts

      - name: Copy the files to the dev server
        run: rsync -avz --delete -e "ssh -p $SSH_PORT" public/ "$SSH_USER@$SSH_HOST:${DEPLOY_PATH:?is not set}/"

      - name: Check that the new version is live
        run: |
          for attempt in $(seq 12); do
            live=$(curl --fail --silent "$SITE_URL/version.txt" || true)
            if [ "$live" = "$GITHUB_SHA" ]; then
              echo "Live version: $live"
              exit 0
            fi
            echo "Attempt $attempt: not live yet, waiting 5 seconds"
            sleep 5
          done
          echo "The new version did not go live"
          exit 1

      - name: Check that the JavaScript is live
        run: curl --fail --silent --show-error --retry 12 --retry-delay 5 --retry-all-errors --output /dev/null "$SITE_URL/js/app.js"

      # NEW: confirm that PHP really runs on the server
      - name: Check that PHP works on the server
        run: curl --fail --silent --show-error --retry 12 --retry-delay 5 --retry-all-errors "$SITE_URL/api/hello.php" | grep '"message":"Hello from PHP!"'
```

Set `php-version` to the version you noted in step 14. Code that works on one version can fail on another.

There are three PHP checks, and each finds a different problem:

| Check | Finds |
|---|---|
| `php -l` | Syntax mistakes, such as a missing semicolon |
| Test the endpoint on the runner | Code that is valid but crashes or returns the wrong thing |
| Check on the server | Server problems, such as PHP-FPM not running |

```bash
git add .github/workflows/ci.yml
git commit -m "ci: check PHP before and after deploying" \
  -m "Check the syntax of all PHP files and call the endpoint on the runner, so that broken PHP stops the deployment." \
  -m "Call the endpoint on the dev server after deploying, because PHP also depends on the server's own configuration."
git push
```

**Check:** both jobs are green, and the log shows the new PHP steps.

**Try it:** repeat step 5 with a new practice branch, but remove a semicolon from `hello.php`. Which step turns red? Does `deploy` run?

---

# Part G: Release

## Step 17: Merge `dev` into `main`

**Goal:** mark the tested code as stable.

1. On GitHub, open a pull request **from** `dev` **into** `main`.
2. Use the title `Release: website with TypeScript and PHP`.
3. In the description, list what changed and how you tested it.
4. Wait for the `check` job to turn green. `deploy` is skipped, because this is a pull request.
5. Ask a teammate to review it.
6. Click **Merge pull request**. Don't delete the `dev` branch.

Update your PC:

```bash
git switch main
git pull
git log --oneline --graph
git switch dev
```

**Check:** the log shows every commit you made, plus the merge commit.

Merging to `main` doesn't deploy anything yet. In a real project, `main` would deploy to a **production** server.

---

# What you learned

When you add a new language to a project, ask these four questions:

| Question | HTML | TypeScript | PHP |
|---|---|---|---|
| How do I **check** it? | `htmlhint` | The compiler (`tsc`) | `php -l`, and call the endpoint |
| Does it need a **build**? | No | Yes: `npm ci`, `npm run build` | No |
| What does the **server** need? | nginx | Nothing new | PHP-FPM and an nginx rule |
| How do I know it is **live**? | Read `version.txt` | Download `app.js` | Call `hello.php` |

**What to try next:**

1. Protect `dev` and `main` in **Settings → Branches**, so that code can't be merged while checks are red.
2. Add a production server: a second `deploy` job that runs on pushes to `main`, with its own `PROD_` secrets.
3. Add a domain name and HTTPS with Let's Encrypt.

# Troubleshooting

Start with the log: **Actions** → the failed run → the red job → the red step. Look for the **first** error, because later ones are often caused by it.

| Problem | Likely cause | Fix |
|---|---|---|
| The workflow doesn't start | Wrong folder name or wrong branch | The file must be `.github/workflows/ci.yml`, and you must push to `dev`. |
| "Invalid workflow file" | YAML spacing | Use two spaces per level and no tabs. Compare with the tutorial. |
| `Connection timed out` in the SSH step | The runner can't reach the VM | Check the IP address, that `DEV_SSH_PORT` is right, and that this port is open to the internet, not only to your own IP address. |
| `Permission denied (publickey)` | Wrong key or wrong user | `DEV_SSH_KEY` must be the full private key, and `DEV_SSH_USER` must be `deployer` (Path B: your own username). Repeat the check in step 7. |
| `Host key verification failed` | `DEV_SSH_KNOWN_HOSTS` is wrong, or the VM was recreated | Repeat step 9 and update the secret. |
| `error in libcrypto` | The private key was not copied completely | Paste `DEV_SSH_KEY` again, with the `BEGIN` and `END` lines. |
| `rsync: ... Permission denied (13)` | `deployer` doesn't own the folder | Path B: ask the person who manages the server. Path A, on the server: `sudo chown -R deployer:deployer /var/www/ci-cd-tutorial` |
| 403 Forbidden after a deployment | No `index.html` in the website folder | On the server: `ls -la DEPLOY_PATH`. Check that `public/` ends with `/` in the `rsync` command. |
| 502 Bad Gateway on a `.php` page | PHP-FPM isn't running | On the server: `systemctl status 'php*-fpm'` |
| The browser downloads the `.php` file | nginx has no PHP rule | Repeat step 14. |
| `npm ci` fails | `package-lock.json` is missing or out of date | Run `npm install`, then commit `package-lock.json`. |
| The old page, or a 404, still shows after a green deployment | Browser cache, or the server remembers files for a short time | Wait a minute, then press `Ctrl+Shift+R`. |

**If a private key is ever leaked or committed,** deleting the file isn't enough, because it stays in the Git history. Remove its line from the deploy user's `.ssh/authorized_keys` on the server, create a new key (step 7), and update the `DEV_SSH_KEY` secret (step 9).
