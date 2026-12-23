const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";

export type ImgbbUploadResult = {
  url: string;
  displayUrl: string;
  thumbUrl: string;
  deleteUrl: string;
};

export function isImgbbConfigured() {
  return Boolean(process.env.IMGBB_API_KEY?.trim());
}

export async function uploadToImgbb(
  base64Image: string,
  name?: string,
): Promise<ImgbbUploadResult> {
  const key = process.env.IMGBB_API_KEY?.trim();
  if (!key) {
    throw new Error("IMGBB_API_KEY haijawekwa kwenye server.");
  }

  const form = new FormData();
  form.append("key", key);
  form.append("image", base64Image);
  if (name) form.append("name", name);

  const res = await fetch(IMGBB_UPLOAD_URL, {
    method: "POST",
    body: form,
    cache: "no-store",
  });

  const json = (await res.json()) as {
    success?: boolean;
    error?: { message?: string };
    data?: {
      url?: string;
      display_url?: string;
      delete_url?: string;
      thumb?: { url?: string };
    };
  };

  if (!res.ok || !json.success || !json.data?.url) {
    throw new Error(json.error?.message || `ImgBB imeshindwa kupakia picha (${res.status}).`);
  }

  return {
    url: json.data.url,
    displayUrl: json.data.display_url ?? json.data.url,
    thumbUrl: json.data.thumb?.url ?? json.data.url,
    deleteUrl: json.data.delete_url ?? "",
  };
}
