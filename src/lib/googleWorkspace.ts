import { TransferFileItem } from '../types/transfer';

const EMP_FOLDER_NAME = 'EMP Client Transfers';

interface DriveFileResponse {
  id: string;
  name: string;
  size?: string;
  mimeType: string;
  webViewLink?: string;
  webContentLink?: string;
  thumbnailLink?: string;
}

function formatWorkspaceApiError(prefix: string, rawText: string): string {
  try {
    const parsed = JSON.parse(rawText) as {
      error?: {
        message?: string;
        details?: Array<{
          reason?: string;
          metadata?: { activationUrl?: string; serviceTitle?: string };
        }>;
      };
    };
    const errObj = parsed?.error;
    const disabledDetail = errObj?.details?.find(
      (d) => d.reason === 'SERVICE_DISABLED'
    );
    if (disabledDetail?.metadata?.activationUrl) {
      const title = disabledDetail.metadata.serviceTitle || 'Google Workspace API';
      return `${title} is not enabled on your Google Cloud project yet. Open ${disabledDetail.metadata.activationUrl} to enable it, wait 1-2 minutes, and try again.`;
    }
    if (errObj?.message) {
      return `${prefix}: ${errObj.message}`;
    }
  } catch {
    // Non-JSON response body
  }
  return `${prefix}: ${rawText}`;
}

export async function ensureEmpFolder(accessToken: string): Promise<string> {
  const query = encodeURIComponent(
    `name = '${EMP_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (searchRes.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!searchRes.ok) {
    const errText = await searchRes.text();
    throw new Error(formatWorkspaceApiError('Google Drive folder lookup failed', errText));
  }

  const searchJson = (await searchRes.json()) as { files?: { id: string; name: string }[] };
  if (searchJson.files && searchJson.files.length > 0) {
    return searchJson.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: EMP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(formatWorkspaceApiError('Could not create Drive folder', errText));
  }

  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadFileToDriveResumable(
  accessToken: string,
  file: File,
  folderId: string,
  onProgress: (loadedBytes: number, totalBytes: number) => void
): Promise<TransferFileItem> {
  const metadata = {
    name: file.name,
    parents: [folderId],
    mimeType: file.type || 'application/octet-stream',
  };

  const initRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,mimeType,webViewLink,webContentLink,thumbnailLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': file.type || 'application/octet-stream',
        'X-Upload-Content-Length': String(file.size),
      },
      body: JSON.stringify(metadata),
    }
  );

  if (initRes.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new Error(formatWorkspaceApiError(`Failed to start Drive upload for ${file.name}`, errText));
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive did not return a resumable upload session URL.');
  }

  const uploadedFile = await new Promise<DriveFileResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(event.loaded, event.total);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as DriveFileResponse);
        } catch {
          reject(new Error('Invalid response from Google Drive upload.'));
        }
      } else if (xhr.status === 401) {
        reject(new Error('AUTH_EXPIRED'));
      } else {
        reject(new Error(`Drive upload error (${xhr.status}): ${xhr.responseText}`));
      }
    };

    xhr.onerror = () => {
      reject(new Error(`Network error while uploading ${file.name}.`));
    };

    xhr.send(file);
  });

  // Set reader permission for client portal access
  const permRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploadedFile.id)}/permissions`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    }
  );

  if (!permRes.ok) {
    const errText = await permRes.text();
    throw new Error(`Uploaded file but failed to set client share permissions: ${errText}`);
  }

  // Re-fetch file links after permission is applied
  const metaRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploadedFile.id)}?fields=id,name,size,mimeType,webViewLink,webContentLink,thumbnailLink`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  const finalMeta = metaRes.ok
    ? ((await metaRes.json()) as DriveFileResponse)
    : uploadedFile;

  const previewUrl = `https://drive.google.com/file/d/${finalMeta.id}/preview`;
  const downloadUrl =
    finalMeta.webContentLink ||
    `https://drive.google.com/uc?export=download&id=${finalMeta.id}`;

  return {
    driveFileId: finalMeta.id,
    name: finalMeta.name || file.name,
    size: Number(finalMeta.size ?? file.size),
    mimeType: finalMeta.mimeType || file.type || 'application/octet-stream',
    previewUrl,
    downloadUrl,
    ...(finalMeta.thumbnailLink ? { thumbnailUrl: finalMeta.thumbnailLink } : {}),
  };
}

export async function deleteDriveFile(accessToken: string, driveFileId: string): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`Failed to remove Drive file (${driveFileId}): ${errText}`);
  }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function base64UrlEncodeUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface SendGmailTransferParams {
  toEmail: string;
  toName: string;
  subject: string;
  plainBody: string;
  transferTitle: string;
  portalUrl: string;
  fileSummary: string;
  expiryDateText: string;
  isPasswordProtected: boolean;
  accentColor: string;
  companyName: string;
  senderName: string;
}

export async function sendTransferEmailViaGmail(
  accessToken: string,
  params: SendGmailTransferParams
): Promise<void> {
  const boundary = `emp_boundary_${Date.now().toString(36)}`;
  const safeRecipient = params.toName
    ? `"${params.toName.replace(/"/g, '')}" <${params.toEmail}>`
    : params.toEmail;

  const safeBodyParagraphs = escapeHtml(params.plainBody)
    .split('\n')
    .map((line) => (line.trim() === '' ? '<br/>' : `<p style="margin:0 0 10px 0;">${line}</p>`))
    .join('');

  const safePortalUrl = params.portalUrl.startsWith('http') ? params.portalUrl : '#';
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(params.accentColor)
    ? params.accentColor
    : '#EA580C';

  const htmlBody = `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
            <tr>
              <td style="background-color:#0f172a;padding:24px 28px;border-bottom:4px solid ${safeAccent};">
                <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#fdba74;margin-bottom:6px;">Electrical Panel Board Documentation · Since 1992</div>
                <div style="font-size:20px;font-weight:700;color:#ffffff;">${escapeHtml(params.companyName)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <div style="font-size:18px;font-weight:600;color:#0f172a;margin-bottom:6px;">${escapeHtml(params.transferTitle)}</div>
                <div style="font-size:13px;color:#475569;margin-bottom:20px;">${escapeHtml(params.fileSummary)} &middot; Valid until ${escapeHtml(params.expiryDateText)}</div>
                <div style="font-size:14px;line-height:1.6;color:#334155;margin-bottom:24px;">
                  ${safeBodyParagraphs}
                </div>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
                  <tr>
                    <td style="background-color:${safeAccent};border-radius:8px;">
                      <a href="${escapeHtml(safePortalUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                        Preview &amp; Download Panel Files
                      </a>
                    </td>
                  </tr>
                </table>
                ${
                  params.isPasswordProtected
                    ? `<div style="padding:12px 14px;background-color:#fff7ed;border:1px solid #fed7aa;border-radius:8px;font-size:13px;color:#7c2d12;margin-top:16px;">
                        <strong>Passcode Required:</strong> This transfer is protected by an access passcode. If you do not have the passcode separately, please reply to ${escapeHtml(params.senderName)}.
                      </div>`
                    : ''
                }
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
                Sent via ${escapeHtml(params.companyName)} (<a href="https://www.emp.lk" style="color:#c2410c;text-decoration:none;">www.emp.lk</a>) &middot; Direct link: <a href="${escapeHtml(safePortalUrl)}" style="color:#0f172a;">${escapeHtml(safePortalUrl)}</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const encodedSubject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(params.subject)))}?=`;

  const rawEmail = [
    `To: ${safeRecipient}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    params.plainBody,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    htmlBody,
    '',
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      raw: base64UrlEncodeUtf8(rawEmail),
    }),
  });

  if (res.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(formatWorkspaceApiError('Gmail failed to send message', errText));
  }
}
