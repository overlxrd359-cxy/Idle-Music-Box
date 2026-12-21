const REPO = "overlxrd359-cxy/Idle-Music-Box";

async function fetchLatestRelease() {
  const apiUrl = `https://api.github.com/repos/${REPO}/releases/latest`;
  const resp = await fetch(apiUrl, {
    headers: {
      "User-Agent": "Idle-Music-Box-Download-Proxy",
      Accept: "application/vnd.github+json",
    },
    cf: { cacheTtl: 300, cacheEverything: true },
  });

  if (!resp.ok) {
    throw new Error(`GitHub Release API returned ${resp.status}`);
  }
  return resp.json();
}

async function handleDownload(platform) {
  try {
    const release = await fetchLatestRelease();
    const assets = Array.isArray(release.assets) ? release.assets : [];

    const winExe =
      assets.find((a) => a.name.endsWith(".exe")) ||
      assets.find((a) => a.name.endsWith(".msi"));
    const macDmg = assets.find((a) => a.name.endsWith(".dmg"));

    if (platform === "latest") {
      return new Response(
        JSON.stringify({
          tag: release.tag_name || "v1.3.5",
          publishedAt: release.published_at || null,
          win: winExe ? { name: winExe.name, size: winExe.size } : null,
          mac: macDmg ? { name: macDmg.name, size: macDmg.size } : null,
        }),
        {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        },
      );
    }

    const target =
      platform === "win" || platform === "windows"
        ? winExe
        : platform === "mac" || platform === "macos"
          ? macDmg
          : null;

    if (!target || !target.browser_download_url) {
      return new Response(
        "安装包正在云端构建中，请稍候片刻后刷新重试。",
        {
          status: 404,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        },
      );
    }

    const fileResp = await fetch(target.browser_download_url, {
      headers: { "User-Agent": "Idle-Music-Box-Download-Proxy" },
      redirect: "follow",
    });

    if (!fileResp.ok || !fileResp.body) {
      return new Response(`下载源暂时不可用 (${fileResp.status})，请稍后重试。`, {
        status: 502,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    const headers = new Headers();
    headers.set("Content-Type", "application/octet-stream");
    headers.set(
      "Content-Disposition",
      `attachment; filename="${target.name}"`,
    );
    if (fileResp.headers.has("Content-Length")) {
      headers.set("Content-Length", fileResp.headers.get("Content-Length"));
    }
    headers.set("Cache-Control", "public, max-age=3600");

    return new Response(fileResp.body, { status: 200, headers });
  } catch (err) {
    return new Response(`获取最新版本失败：${err.message}`, {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/download/")) {
      const platform = url.pathname
        .slice("/download/".length)
        .replace(/\/+$/, "")
        .toLowerCase();
      return handleDownload(platform);
    }
    return env.ASSETS.fetch(request);
  },
};
