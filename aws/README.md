# AWS Photo Backend Setup (`tonyanna.com`)

This single CloudFormation template (`aws/template.yaml`) adds live, multi-device photo uploads to your existing AWS account:

- **S3 bucket** — stores resized progressive JPEGs (`1600px` + `800px`) with direct public read URLs (`photos/*` only).
- **DynamoDB table** — stores places, dates, people tags, notes, and hero featured state (`PAY_PER_REQUEST`, typically pennies/month).
- **Lambda Function URL API** — handles `GET /moments`, `POST /moments`, and `DELETE /moments/:id`, protected by your chosen family passcode (no AWS keys or GitHub tokens in the browser).

## 1. Deploy the Stack (~2 minutes, no CLI required)

1. Open the **AWS CloudFormation Console** (in the same region you prefer, e.g. `us-east-1`).
2. Click **Create stack → With new resources (standard)**.
3. Under *Specify template*, choose **Upload a template file** → select `aws/template.yaml` → **Next**.
4. Enter:
   - **Stack name:** `tonyanna-photos`
   - **AdminPasscode:** pick a family passcode (6+ characters) for uploading/deleting photos.
   - **AllowedOrigins:** leave the default (`https://tonyanna.com,https://www.tonyanna.com,http://localhost:3000`).
5. Click **Next → Next**, check **"I acknowledge that AWS CloudFormation might create IAM resources"**, and click **Submit**.
6. Wait ~1–2 minutes until status shows **`CREATE_COMPLETE`**, then open the **Outputs** tab and copy **`ApiUrl`** (e.g. `https://xxxx.lambda-url.us-east-1.on.aws/`).

## 2. Connect `tonyanna.com` to the API

1. Open the **AWS Amplify Console** → your **`tonyanna`** app → **Hosting → Environment variables**.
2. Add variable:
   - **Key:** `REACT_APP_API_URL`
   - **Value:** the `ApiUrl` you copied (with or without trailing slash).
3. Click **Save**, then trigger a **Redeploy** (Amplify → Deployments → **Redeploy this version**).

*(For local development, add `REACT_APP_API_URL=https://...` to `.env.local` and restart `npm start`.)*

## 3. Done — Upload from Any Device

- Click **`+ Add photo`** on `tonyanna.com`, choose your photo, enter Place/Date/People/Note + your **Family passcode**, and click **`Upload to tonyanna.com`**.
- The photo is stored in S3 + DynamoDB and appears **immediately on every phone and computer**—no GitHub token, no rebuild wait.
- Your original two photos (`Enson` and `UNC`) stay safely bundled in `src/data/moments.js`.
- To change your passcode later: CloudFormation → `tonyanna-photos` → **Update** → *Use current template* → update **`AdminPasscode`**.
