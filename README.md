# forge

A command-line tool that creates a new Next.js project with Docker, a GitLab CI pipeline and deploy scripts already set up.

```bash
forge nextjs my-app
```

## Why it exists

At my last job, every new project started with the same hour of setup: the Next.js boilerplate, the Dockerfile, the CI pipeline and the deploy scripts, copied by hand and slightly different each time. Forge does it in one command.

## What it does

1. Clones [frontend-template](https://github.com/Kziboh/frontend-template), a Next.js (App Router) starter with Tailwind CSS.
2. Asks for the AWS role the pipeline should use.
3. Generates these files:

   | File                     | Purpose                                             |
   | ------------------------ | --------------------------------------------------- |
   | `Dockerfile`             | Multi-stage build on Node 22                        |
   | `.gitlab-ci.yml`         | Lint, build and test on merge requests, then deploy |
   | `deploy/stage_deploy.sh` | Deploys the `dev` branch to staging                 |
   | `deploy/prod_deploy.sh`  | Deploys the `main` branch to production             |

4. Sets the project name in `package.json` and `package-lock.json`.
5. Starts a fresh Git repository on `main`, with no link to the template.

## Design decisions

### Stored templates

The starter project lives in its own repository, not inside forge. Files that need values filled in are small JavaScript generators in the template's `templates/` folder. Forge runs them, writes the results and removes the folder.

This means the template can be updated without releasing a new version of forge. The trade-off is that forge always uses the latest template, so projects created at different times can differ, and creating one needs network access.

### OIDC instead of stored AWS keys

The pipeline uses GitLab's OpenID Connect (OIDC) token to assume an AWS role for each deploy job. AWS returns temporary credentials, so there are no long-lived access keys to store in GitLab, leak or rotate.

### SSM instead of SSH

The deploy scripts send their commands to each server through AWS Systems Manager, not over SSH. The SSM agent on the server connects out to AWS, so deploying needs no open port 22, and there are no SSH keys to store in CI.

Together with OIDC, this means the pipeline holds no long-lived secrets: access comes from temporary credentials, and what it can do is controlled by IAM.

## Requirements

- Node.js 22.13 or later
- Git 2.28 or later
- pnpm, to build forge

## Install

forge isn't published to npm yet, so install it from source:

```bash
git clone https://github.com/Kziboh/forge.git
cd forge
pnpm install        # also builds the project
cd ..
npm install -g ./forge
```

Run the last command from outside the `forge` folder. Inside it, npm refuses because the project requires pnpm.

The global `forge` command links to this folder, so keep it. To uninstall:

```bash
npm uninstall -g @kziboh/forge
```

## Usage

```bash
forge nextjs my-app
```

forge asks for an AWS role ARN. Press Enter to skip, and replace the placeholder in `.gitlab-ci.yml` later.

To pass the ARN up front and skip the question:

```bash
forge nextjs my-app --role-arn arn:aws:iam::123456789012:role/gitlab-ci-deploy
```

Then start the new project:

```bash
cd my-app
npm install
cp .env.example .env.local
npm run dev
```

| Command or option       | Description                                |
| ----------------------- | ------------------------------------------ |
| `nextjs <project-name>` | Create a new Next.js project (also `next`) |
| `--role-arn <arn>`      | AWS role the GitLab pipeline assumes       |
| `-V, --version`         | Show the version                           |
| `-h, --help`            | Show help                                  |

## Setting up deployment

The pipeline is written for GitLab.com and deploys to EC2 instances through AWS Systems Manager (SSM), in `us-east-2`. Edit the generated files if you need something else.

### In AWS

1. Add `https://gitlab.com` as an OIDC identity provider in IAM, with the audience `gitlab.com`.
2. Create a role that only your project's `main` and `dev` branches can assume. Replace the account ID and `my-group/my-app`:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Principal": {
           "Federated": "arn:aws:iam::123456789012:oidc-provider/gitlab.com"
         },
         "Action": "sts:AssumeRoleWithWebIdentity",
         "Condition": {
           "StringEquals": {
             "gitlab.com:aud": "gitlab.com",
             "gitlab.com:sub": [
               "project_path:my-group/my-app:ref_type:branch:ref:main",
               "project_path:my-group/my-app:ref_type:branch:ref:dev"
             ]
           }
         }
       }
     ]
   }
   ```

3. Give the role `ssm:SendCommand` and `ssm:GetCommandInvocation`, limited to the instances you deploy to.

### On each server

The deploy scripts expect an Ubuntu instance with:

- the SSM agent running, and an instance profile that includes the `AmazonSSMManagedInstanceCore` policy
- Git, Docker with Docker Compose, and nginx

The app is checked out to `/var/www/html/<project-name>`. Configuring nginx to serve it is up to you.

### In GitLab

Add these CI/CD variables, each a comma-separated list of EC2 instance IDs:

- `STAGE_INSTANCE_IDS`
- `PROD_INSTANCE_IDS`

Pushing to `dev` deploys to staging. A push to `main` creates a production job that you start by hand.

## Development

```bash
pnpm dev            # run from source and restart on changes
pnpm build:watch    # rebuild dist/, which the global command runs
```

## License

[MIT](LICENSE)
