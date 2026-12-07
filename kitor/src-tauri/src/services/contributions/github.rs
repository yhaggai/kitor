use super::{MAX_CATALOG_BYTES, REPO};
use reqwest::{Client, Method};
use serde_json::Value;
use std::time::Duration;

pub fn client() -> Result<Client, String> {
    Client::builder()
        .user_agent("Kitor-translation-contributions")
        .timeout(Duration::from_secs(40))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "Could not initialize GitHub connection".into())
}
pub fn encode(value: &str) -> String {
    percent_encoding::utf8_percent_encode(value, percent_encoding::NON_ALPHANUMERIC).to_string()
}
pub fn string(value: &Value, field: &str) -> Result<String, String> {
    value[field]
        .as_str()
        .map(str::to_owned)
        .ok_or_else(|| format!("GitHub response omitted {field}"))
}
pub async fn bounded(mut response: reqwest::Response, max: usize) -> Result<String, String> {
    let status = response.status();
    if !status.is_success() {
        return Err(format!(
            "GitHub returned HTTP {}. Check sign-in, permissions, or rate limits and retry.",
            status.as_u16()
        ));
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|_| "GitHub response was interrupted")?
    {
        if bytes.len() + chunk.len() > max {
            return Err("GitHub response exceeds size limit".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    String::from_utf8(bytes).map_err(|_| "GitHub response was not UTF-8".into())
}
pub async fn api(path: &str, body: Option<Value>, token: Option<&str>) -> Result<Value, String> {
    let mut request = client()?
        .request(
            if body.is_some() {
                Method::POST
            } else {
                Method::GET
            },
            format!("https://api.github.com/{path}"),
        )
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28");
    if let Some(token) = token {
        request = request.bearer_auth(token);
    }
    if let Some(body) = body {
        request = request.json(&body);
    }
    let text = bounded(
        request.send().await.map_err(|_| "Could not reach GitHub")?,
        8_000_000,
    )
    .await?;
    serde_json::from_str(&text).map_err(|_| "Invalid GitHub response".into())
}
pub async fn file_blob_sha(path: &str, commit: &str) -> Result<String, String> {
    let (directory, _) = path.rsplit_once('/').ok_or("Invalid translation source path")?;
    let entries = api(
        &format!("repos/{REPO}/contents/{directory}?ref={}", encode(commit)),
        None,
        None,
    )
    .await?;
    let entry = entries
        .as_array()
        .and_then(|entries| entries.iter().find(|entry| entry["path"].as_str() == Some(path)))
        .ok_or("This translation source is not yet available on Kitor’s default branch.")?;
    string(entry, "sha")
}

pub fn blob_sha(source: &str) -> String {
    use sha1::{Digest, Sha1};
    let mut hash = Sha1::new();
    hash.update(format!("blob {}\0", source.len()));
    hash.update(source.as_bytes());
    format!("{:x}", hash.finalize())
}

pub async fn raw(path: &str, sha: &str, token: Option<&str>) -> Result<String, String> {
    let mut request = client()?
        .get(format!(
            "https://api.github.com/repos/{REPO}/contents/{path}?ref={}",
            encode(sha)
        ))
        .header("Accept", "application/vnd.github.raw+json");
    if let Some(token) = token {
        request = request.bearer_auth(token);
    }
    let response = request
        .send()
        .await
        .map_err(|_| "Could not load translation source from GitHub")?;
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Err(
            "This translation source is not yet available on Kitor’s default branch.".into(),
        );
    }
    bounded(response, MAX_CATALOG_BYTES).await
}
