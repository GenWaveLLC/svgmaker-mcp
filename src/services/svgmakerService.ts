import { SVGMakerClient, Types as SVGMakerTypes } from '@genwave/svgmaker-sdk';

let svgMaker: SVGMakerClient;

export function createSvgmakerClient(
  apiKey: string,
  rateLimitRpmStr?: string,
  baseUrl?: string,
  accessToken?: string
): SVGMakerClient {
  const rateLimit = rateLimitRpmStr ? parseInt(rateLimitRpmStr, 10) : 2;
  const config: any = {
    logging: false, // Disable logging to prevent stdout pollution
    rateLimit: rateLimit, // RPM
    debug: false, // Enable debug mode
    timeout: 180000, // 180s timeout
    maxRetries: 0, // Do not retry requests
  };

  // Add baseUrl to config if provided
  if (baseUrl) {
    config.baseUrl = baseUrl;
  }

  // OAuth Bearer mode (HTTP transport): when an access token is supplied we ask
  // the SDK to send `Authorization: Bearer <accessToken>` instead of `x-api-key`,
  // and pass an empty positional apiKey. The stdio path never sets this, so it
  // keeps flowing the apiKey as `x-api-key` exactly as before.
  if (accessToken) {
    config.accessToken = accessToken;
    return new SVGMakerClient('', config);
  }

  return new SVGMakerClient(apiKey, config);
}

export function initializeSvgmakerService(
  apiKey: string,
  rateLimitRpmStr?: string,
  baseUrl?: string
) {
  svgMaker = createSvgmakerClient(apiKey, rateLimitRpmStr, baseUrl);
}

export async function generateSVG(
  params: SVGMakerTypes.GenerateParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.GenerateResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  const configuredParams = {
    ...params,
    svgText: !params.raster,
    storage: params.raster ? false : (params.storage ?? true),
  };
  const result = await c.generate.configure(configuredParams).execute();
  return result;
}

export async function editSVG(
  params: SVGMakerTypes.EditParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.EditResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  const configuredParams = {
    ...params,
    svgText: !params.raster,
    storage: params.raster ? false : (params.storage ?? true),
  };
  const result = await c.edit.configure(configuredParams).execute();
  return result;
}

export async function convertImageToSVG(
  params: SVGMakerTypes.AiVectorizeParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.AiVectorizeResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  const configuredParams = { ...params, svgText: true, storage: true };
  const result = await c.convert.aiVectorize.configure(configuredParams).execute();
  return result;
}

export async function removeBackground(
  params: SVGMakerTypes.RemoveBackgroundParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.RemoveBackgroundResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  // Always request svgText so local-save mode has SVG content; respect the caller's
  // storage choice (true/false), defaulting to true when unspecified.
  const configuredParams = { ...params, svgText: true, storage: params.storage ?? true };
  const result = await c.removeBackground.configure(configuredParams).execute();
  return result;
}

export async function prepareUpload(
  params: SVGMakerTypes.UploadPrepareParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.UploadPrepareResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.upload.prepare(params);
}

/** Raw request to a v1 plugin route the SDK has no call for, with the client's base URL and credential. */
async function pluginRequest(
  path: string,
  init: RequestInit,
  client?: SVGMakerClient
): Promise<Response> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  const { baseUrl, accessToken, apiKey } = c.getConfig();
  const auth: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : { 'x-api-key': apiKey };
  return fetch(`${baseUrl}${path}`, { ...init, headers: { ...auth, ...init.headers } });
}

/** Links a generation to a Claude upload card, so a reopened chat can show it again. */
export async function linkCardResult(
  cardId: string,
  generationId: string,
  client?: SVGMakerClient
): Promise<void> {
  const response = await pluginRequest(
    `/v1/plugin/cards/${encodeURIComponent(cardId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ generationId }),
    },
    client
  );
  if (!response.ok) throw new Error(`Linking the card failed (${response.status}).`);
}

/** The generation linked to a Claude upload card and its credit cost, or undefined when there is none. */
export async function findCardResult(
  cardId: string,
  client?: SVGMakerClient
): Promise<{ generationId: string; creditsUsed?: number } | undefined> {
  const response = await pluginRequest(
    `/v1/plugin/cards/${encodeURIComponent(cardId)}`,
    { method: 'GET' },
    client
  );
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`Reading the card failed (${response.status}).`);
  const body = (await response.json()) as {
    data?: { generationId?: string; creditsUsed?: number };
  };
  const generationId = body.data?.generationId;
  return generationId ? { generationId, creditsUsed: body.data?.creditsUsed } : undefined;
}

export async function getAccountInfo(
  client?: SVGMakerClient
): Promise<SVGMakerTypes.AccountResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.account.getInfo();
}

export async function getAccountUsage(
  params?: SVGMakerTypes.AccountUsageParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.AccountUsageResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.account.getUsage(params);
}

export async function listGenerations(
  params?: SVGMakerTypes.GenerationsListParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.GenerationsListResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.generations.list(params);
}

export async function getGeneration(
  id: string,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.GenerationResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.generations.get(id);
}

export async function deleteGeneration(
  id: string,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.GenerationDeleteResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.generations.delete(id);
}

export async function shareGeneration(
  id: string,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.GenerationShareResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.generations.share(id);
}

export async function downloadGeneration(
  id: string,
  params?: SVGMakerTypes.GenerationDownloadParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.GenerationDownloadResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.generations.download(id, params);
}

export async function listGallery(
  params?: SVGMakerTypes.GalleryListParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.GalleryListResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.gallery.list(params);
}

export async function getGalleryItem(
  id: string,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.GalleryItemResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.gallery.get(id);
}

export async function downloadGalleryItem(
  id: string,
  params?: SVGMakerTypes.GalleryDownloadParams,
  client?: SVGMakerClient
): Promise<SVGMakerTypes.GalleryDownloadResponse> {
  const c = client ?? svgMaker;
  if (!c) throw new Error('SVGMakerService not initialized.');
  return await c.gallery.download(id, params);
}
