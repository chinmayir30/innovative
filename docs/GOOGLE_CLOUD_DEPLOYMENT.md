# Google Cloud Deployment

This project is a Docker Compose application with two runtime services:

- `app`: Node.js/Express server that serves the static website, admin pages, and REST API.
- `mongodb`: MongoDB container with a persistent Docker volume.

Because the database is requested to run with Docker, the simplest Google Cloud target is a Compute Engine VM running Docker Compose. Cloud Run is a good fit for the Node app, but it should not run MongoDB as a sidecar database with persistent state.

## Prerequisites

1. Install the Google Cloud CLI.
2. Authenticate and select a billing-enabled project:

   ```bash
   gcloud auth login
   gcloud config set project PROJECT_ID
   ```

3. Enable the required APIs:

   ```bash
   gcloud services enable compute.googleapis.com
   ```

## Create A VM

```bash
gcloud compute instances create innovate-electronics \
  --zone=asia-south1-a \
  --machine-type=e2-medium \
  --boot-disk-size=30GB \
  --image-family=debian-12 \
  --image-project=debian-cloud \
  --tags=http-server,https-server
```

Open HTTP traffic:

```bash
gcloud compute firewall-rules create allow-innovate-http \
  --allow=tcp:80,tcp:5000 \
  --target-tags=http-server \
  --description="Allow Innovate Electronics web traffic"
```

## Install Docker On The VM

```bash
gcloud compute ssh innovate-electronics --zone=asia-south1-a

sudo apt-get update
sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"
exit
```

Reconnect after the group change:

```bash
gcloud compute ssh innovate-electronics --zone=asia-south1-a
```

## Upload And Run

From your local project directory:

```bash
gcloud compute scp --recurse . innovate-electronics:~/innovate-electronics --zone=asia-south1-a
```

On the VM:

```bash
cd ~/innovate-electronics
cp backend/.env.example backend/.env
```

Edit `backend/.env` for production:

- `APP_URL=http://EXTERNAL_VM_IP` or your domain.
- `FRONTEND_URL=http://EXTERNAL_VM_IP` or your domain.
- `JWT_SECRET` must be a long random value.
- SMTP values must be real credentials if contact/newsletter email should work.

Start the stack:

```bash
docker compose up -d --build
docker compose ps
```

Verify:

```bash
curl http://localhost:5000/api/health
curl http://localhost:5000/robots.txt
curl http://localhost:5000/sitemap.xml
```

## Production Notes

- Point your domain DNS `A` record to the VM external IP.
- Use a reverse proxy such as Nginx or Caddy for HTTPS on ports 80/443.
- Back up the Docker volume `mongodb_data` regularly.
- Do not commit production `.env` secrets.
- For higher availability, move MongoDB to MongoDB Atlas or Google Cloud managed infrastructure and deploy only the Node app container.
