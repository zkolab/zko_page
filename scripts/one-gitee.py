"""Publish only the approved ZKOLAB One installer parts. No source mirror."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import sys
import time
from urllib import error, parse, request

OWNER = "shan-yujun"
NAME = "zkolab-one-releases"
REPOSITORY = f"{OWNER}/{NAME}"
API = "https://gitee.com/api/v5"
REPO = "/repos/" + REPOSITORY
ROOT = Path(__file__).resolve().parents[1]
PART = 90 * 1024 * 1024
AGENT = {"User-Agent": "ZKOLAB-One-Release/1.0"}


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def api(path, method="GET", fields=None, upload=None):
    token = os.environ["GITEE_TOKEN"]
    headers = {**AGENT, "Authorization": "Bearer " + token}
    payload = None
    if fields:
        payload = parse.urlencode({**fields, "access_token": token}).encode()
    if upload:
        name, content = upload
        if not re.fullmatch(r"ZKOLAB-One-[\w.-]+\.(?:exe|dmg)\.\d{3}", name) or not 0 < len(content) <= PART:
            raise ValueError("Invalid attachment")
        boundary = secrets.token_hex(20)
        headers["Content-Type"] = "multipart/form-data; boundary=" + boundary
        payload = (
            (f'--{boundary}\r\nContent-Disposition: form-data; name="access_token"\r\n\r\n'
             f'{token}\r\n--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\n'
             'Content-Type: application/octet-stream\r\n\r\n').encode()
            + content + f"\r\n--{boundary}--\r\n".encode()
        )
    req = request.Request(API + path, headers=headers, method=method, data=payload)
    try:
        with request.build_opener(NoRedirect).open(req, timeout=300) as res:
            return json.loads(res.read(2**20) or b"{}")
    except error.HTTPError as exc:
        if method == "GET" and exc.code == 404:
            return None
        raise RuntimeError(f"{method} {path} HTTP {exc.code}") from None


def repository(create=False):
    user = api("/user")
    if not user or user.get("login") != OWNER:
        raise RuntimeError("Incorrect Gitee owner")
    info = api(REPO)
    if create and info is None:
        api("/user/repos", "POST", {
            "name": NAME, "path": NAME, "private": "false", "auto_init": "true",
            "description": "ZKOLAB One 桌面应用的官方安装包分卷。请前往 https://zkolab.com 下载完整安装包。",
            "has_issues": "false", "has_wiki": "false", "has_projects": "false",
        })
        info = api(REPO)
    if not info:
        raise RuntimeError("No such public releases repository")
    if info.get("full_name") != REPOSITORY or info.get("private") is not False:
        raise RuntimeError("Unexpected release repository or visibility")
    branch = info.get("default_branch")
    if branch not in ("master", "main"):
        raise RuntimeError("Unexpected release repository default branch")
    print(f"Gitee {REPOSITORY} ({branch}), public", flush=True)
    return branch


def digest(data):
    return hashlib.sha256(data).hexdigest()


def describe(platform, installer, version):
    mac = platform == "macos"
    if not re.fullmatch(r"\d+\.\d+\.\d+-preview\.\d+", version):
        raise ValueError("Invalid preview version")
    tag = ("one-mac-v" if mac else "one-v") + version
    suffix = "macOS-arm64-adhoc.dmg" if mac else "Windows-x64-Setup-unsigned.exe"
    name = f"ZKOLAB-One-{version}-{suffix}"
    if installer.name != name or not installer.is_file() or installer.is_symlink():
        raise ValueError(f"Expected {name}")
    if not 0 < installer.stat().st_size <= PART * 8:
        raise ValueError("Invalid installer length")
    whole = hashlib.sha256()
    parts = []
    with installer.open("rb") as f:
        while data := f.read(PART):
            parts.append({"bytes": len(data), "sha256": digest(data)})
            whole.update(data)
    sha = whole.hexdigest()
    sums = (installer.parent / "SHA256SUMS.txt").read_text("utf-8").splitlines()
    if sums != [sha + "  " + name]:
        raise ValueError("The published file must have its own checked manifest")
    return {
        "version": version, "tag": tag, **({"arch": "arm64"} if mac else {}),
        "filename": name, "bytes": installer.stat().st_size, "sha256": sha,
        "routes": [{"id": "official", "url": f"https://zkolab.com/downloads/{tag}/{name}"}],
        "parts": parts,
    }


def anonymous(tag, name, part):
    url = f"https://gitee.com/{REPOSITORY}/releases/download/{tag}/{name}"
    for attempt in range(4):
        try:
            req = request.Request(url, headers={**AGENT, "Origin": "https://zkolab.com"})
            with request.urlopen(req, timeout=100) as res:
                dest = parse.urlsplit(res.url)
                if dest.scheme != "https" or dest.hostname != "foruda.gitee.com":
                    raise RuntimeError("Unexpected Gitee attachment host")
                if res.headers.get("Access-Control-Allow-Origin") != "*":
                    raise RuntimeError("Cross-origin download unsupported")
                sha = hashlib.sha256()
                length = 0
                while chunk := res.read(1024 * 1024):
                    length += len(chunk)
                    if length > part["bytes"]:
                        raise ValueError("Unexpected Gitee bytes")
                    sha.update(chunk)
                if length != part["bytes"] or sha.hexdigest() != part["sha256"]:
                    raise ValueError(f"Gitee attachment mismatch {name}")
                print(f"Verified {name}, {length} bytes, CORS", flush=True)
                return
        except OSError:
            if attempt == 3:
                raise RuntimeError("Public attachment unavailable " + name) from None
            time.sleep(3 * (attempt + 1))


def publish(platform, installer, manifest, write):
    tag, filename = manifest["tag"], manifest["filename"]
    if not write:
        for idx, part in enumerate(manifest["parts"], 1):
            anonymous(tag, f"{filename}.{idx:03d}", part)
        return
    branch = repository()
    path = REPO + "/releases"
    release = api(path + "/tags/" + tag)
    if release is None:
        system = "macOS" if platform == "macos" else "Windows"
        body = ("请在 [ZKOLAB 官网](https://zkolab.com/#one-download) 选择系统，浏览器会自动下载并合并分卷。"
                "附件是同一个安装包的连续分卷，单个分卷无法运行。\n\n"
                f"完整安装包 {filename}\n\nSHA-256 {manifest['sha256']}")
        if platform == "windows":
            body += "\n\n该 Windows 预览版本尚未签名。"
        else:
            body += "\n\n适用于 Apple 芯片和 macOS 14 或以上，采用本地签名，尚未通过 Apple 公证。"
        release = api(path, "POST", {
            "name": "ZKOLAB One " + manifest["version"] + " · " + system,
            "tag_name": tag, "body": body, "target_commitish": branch, "prerelease": "true",
        })
    if release.get("tag_name") != tag or manifest["sha256"] not in (release.get("body") or ""):
        raise RuntimeError("Existing Gitee tag is for different bytes")
    endpoint = f"{path}/{int(release['id'])}/attach_files"
    with installer.open("rb") as src:
        for idx, part in enumerate(manifest["parts"], 1):
            name = f"{filename}.{idx:03d}"
            data = src.read(part["bytes"])
            if len(data) != part["bytes"] or digest(data) != part["sha256"]:
                raise RuntimeError("Installer changed since validation")
            for attempt in range(3):
                existing = api(endpoint)
                if not isinstance(existing, list):
                    raise RuntimeError("Attachment listing unavailable")
                if any(item["name"] == name for item in existing):
                    break
                try:
                    print(f"Uploading {name}", flush=True)
                    api(endpoint, "POST", upload=(name, data))
                    break
                except (OSError, RuntimeError):
                    if attempt == 2:
                        raise
                    time.sleep(6 * (attempt + 1))
            anonymous(tag, name, part)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["init", "inspect", "plan", "publish", "verify"])
    parser.add_argument("--platform", choices=["windows", "macos"])
    parser.add_argument("--version")
    parser.add_argument("--installer", type=Path)
    args = parser.parse_args()
    if args.command in ("init", "inspect"):
        repository(args.command == "init")
        return
    if not all((args.platform, args.version, args.installer)):
        parser.error("specify --platform, --version and --installer")
    manifest = describe(args.platform, args.installer, args.version)
    if args.command == "plan":
        print(json.dumps(manifest, ensure_ascii=False, indent=2))
        return
    final = json.loads((ROOT / "releases" / f"one-{args.platform}.json").read_text("utf-8"))
    if manifest != final:
        raise ValueError("Installer and approved manifest differ")
    publish(args.platform, args.installer, manifest, args.command == "publish")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, OSError) as exc:
        # A temporary storage URL can contain a signed query string.
        print(str(exc) if isinstance(exc, (ValueError, RuntimeError)) else type(exc).__name__, file=sys.stderr)
        raise SystemExit(1)
