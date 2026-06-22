param(
  [Parameter(Mandatory = $true)]
  [string]$ProjectId,

  [string]$Region = "asia-south1",
  [string]$ServiceName = "innovate-electronics",

  [Parameter(Mandatory = $true)]
  [string]$MongoUri,

  [Parameter(Mandatory = $true)]
  [string]$JwtSecret,

  [string]$AppUrl = "",
  [string]$SmtpHost = "smtp.gmail.com",
  [string]$SmtpPort = "465",
  [string]$SmtpSecure = "true",
  [string]$SmtpUser = "",
  [string]$SmtpPass = "",
  [string]$SmtpFrom = "Innovate Electronics <no-reply@gmail.com>"
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
  throw "Google Cloud CLI is not installed. Install it from https://cloud.google.com/sdk/docs/install, then run this script again."
}

gcloud config set project $ProjectId
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

$repoName = "cloud-run-deploy"
$image = "$Region-docker.pkg.dev/$ProjectId/$repoName/$ServiceName`:latest"

$repositories = gcloud artifacts repositories list --location $Region --format "value(name)"
if ($repositories -notcontains $repoName) {
  gcloud artifacts repositories create $repoName `
    --repository-format=docker `
    --location=$Region `
    --description="Docker images for Cloud Run deployments"
}

gcloud builds submit --tag $image .
if ($LASTEXITCODE -ne 0) {
  throw "Cloud Build failed. Fix the build/upload error and rerun this script."
}

$envVars = @(
  "NODE_ENV=production",
  "MONGO_URI=$MongoUri",
  "JWT_SECRET=$JwtSecret",
  "SMTP_HOST=$SmtpHost",
  "SMTP_PORT=$SmtpPort",
  "SMTP_SECURE=$SmtpSecure",
  "SMTP_USER=$SmtpUser",
  "SMTP_PASS=$SmtpPass",
  "SMTP_FROM=$SmtpFrom"
)

if ($AppUrl.Trim() -ne "") {
  $envVars += "APP_URL=$AppUrl"
  $envVars += "FRONTEND_URL=$AppUrl"
  $envVars += "BASE_URL=$AppUrl"
}

gcloud run deploy $ServiceName `
  --image $image `
  --region $Region `
  --platform managed `
  --allow-unauthenticated `
  --port 5000 `
  --memory 1Gi `
  --cpu 1 `
  --set-env-vars ($envVars -join ",")
if ($LASTEXITCODE -ne 0) {
  throw "Cloud Run deployment failed."
}

$url = gcloud run services describe $ServiceName --region $Region --format "value(status.url)"
Write-Host ""
Write-Host "Deployed: $url"
Write-Host "Health:   $url/api/health"
Write-Host "Admin:    $url/html/employeezone.html"
