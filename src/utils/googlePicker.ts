import {DriveAttachment} from '../types/invoice';

interface GooglePickerDoc {
  id: string;
  name?: string;
  mimeType?: string;
  url?: string;
  sizeBytes?: number;
}

interface GooglePickerResponse {
  action: string;
  docs?: GooglePickerDoc[];
}

interface GoogleNamespace {
  picker: {
    Action: {
      PICKED: string;
      CANCEL: string;
    };
    Feature: {
      MULTISELECT_ENABLED: string;
    };
    ViewId: {
      DOCS: string;
    };
    DocsView: new (viewId?: string) => {
      setIncludeFolders: (val: boolean) => unknown;
      setSelectFolderEnabled: (val: boolean) => unknown;
    };
    DocsUploadView: new () => unknown;
    PickerBuilder: new () => {
      addView: (view: unknown) => ReturnType<GoogleNamespace['picker']['PickerBuilder']['prototype']['addView']>;
      enableFeature: (feature: string) => ReturnType<GoogleNamespace['picker']['PickerBuilder']['prototype']['addView']>;
      setOAuthToken: (token: string) => ReturnType<GoogleNamespace['picker']['PickerBuilder']['prototype']['addView']>;
      setCallback: (cb: (data: GooglePickerResponse) => void) => ReturnType<GoogleNamespace['picker']['PickerBuilder']['prototype']['addView']>;
      setOrigin: (origin: string) => ReturnType<GoogleNamespace['picker']['PickerBuilder']['prototype']['addView']>;
      setLocale: (locale: string) => ReturnType<GoogleNamespace['picker']['PickerBuilder']['prototype']['addView']>;
      build: () => {setVisible: (visible: boolean) => void};
    };
  };
}

interface GapiNamespace {
  load: (api: string, options: {callback: () => void; onerror?: () => void}) => void;
}

declare global {
  interface Window {
    gapi?: GapiNamespace;
    google?: GoogleNamespace;
  }
}

let pickerApiLoadPromise: Promise<void> | null = null;

export function sanitizeExternalDriveUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function loadGooglePickerApi(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Picker works in browser only.'));
  }

  if (window.google?.picker) {
    return Promise.resolve();
  }

  if (pickerApiLoadPromise) {
    return pickerApiLoadPromise;
  }

  pickerApiLoadPromise = new Promise<void>((resolve, reject) => {
    const initPickerModule = () => {
      if (!window.gapi) {
        reject(new Error('تعذّر تحميل مكتبة Google API.'));
        return;
      }
      window.gapi.load('picker', {
        callback: () => {
          if (window.google?.picker) {
            resolve();
          } else {
            reject(new Error('تعذّر تهيئة أداة Google Picker.'));
          }
        },
        onerror: () => {
          reject(new Error('فشل تحميل واجهة Google Picker.'));
        },
      });
    };

    if (window.gapi) {
      initPickerModule();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://apis.google.com/js/api.js"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', initPickerModule, {once: true});
      existingScript.addEventListener(
        'error',
        () => reject(new Error('فشل تحميل سكريبت Google API.')),
        {once: true}
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.defer = true;
    script.onload = initPickerModule;
    script.onerror = () => reject(new Error('فشل تحميل سكريبت Google API.'));
    document.head.appendChild(script);
  }).catch((err) => {
    pickerApiLoadPromise = null;
    throw err;
  });

  return pickerApiLoadPromise;
}

export async function openGooglePicker(
  accessToken: string,
  options?: {multiSelect?: boolean}
): Promise<DriveAttachment[]> {
  if (!accessToken) {
    throw new Error('يرجى تسجيل الدخول بحساب Google أولاً.');
  }

  await loadGooglePickerApi();

  const googlePicker = window.google?.picker;
  if (!googlePicker) {
    throw new Error('أداة Google Picker غير متاحة حالياً.');
  }

  const pickerOrigin =
    window.location.ancestorOrigins &&
    window.location.ancestorOrigins.length > 0
      ? window.location.ancestorOrigins[
          window.location.ancestorOrigins.length - 1
        ]
      : window.location.origin;

  return new Promise<DriveAttachment[]>((resolve) => {
    const docsView = new googlePicker.DocsView(googlePicker.ViewId.DOCS);
    docsView.setIncludeFolders(true);

    let builder = new googlePicker.PickerBuilder()
      .addView(docsView)
      .addView(new googlePicker.DocsUploadView())
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin)
      .setLocale('ar')
      .setCallback((data: GooglePickerResponse) => {
        if (data.action === googlePicker.Action.PICKED) {
          const nowIso = new Date().toISOString();
          const picked: DriveAttachment[] = (data.docs ?? [])
            .filter((d) => Boolean(d.id))
            .map((doc) => ({
              id: doc.id,
              name: doc.name || 'ملف بدون اسم',
              mimeType: doc.mimeType || 'application/octet-stream',
              url:
                sanitizeExternalDriveUrl(doc.url) ||
                `https://drive.google.com/file/d/${encodeURIComponent(
                  doc.id
                )}/view`,
              sizeBytes:
                typeof doc.sizeBytes === 'number' ? doc.sizeBytes : undefined,
              pickedAt: nowIso,
            }));
          resolve(picked);
        } else if (data.action === googlePicker.Action.CANCEL) {
          resolve([]);
        }
      });

    if (options?.multiSelect) {
      builder = builder.enableFeature(googlePicker.Feature.MULTISELECT_ENABLED);
    }

    const picker = builder.build();
    picker.setVisible(true);
  });
}

export async function uploadPdfToGoogleDrive(params: {
  accessToken: string;
  blob: Blob;
  fileName: string;
  description?: string;
}): Promise<DriveAttachment> {
  const {accessToken, blob, fileName, description} = params;
  const safeName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;

  const metadata = {
    name: safeName,
    mimeType: 'application/pdf',
    description:
      description ||
      'مستند صادر من منظومة الشركة الوطنية اللوجيستية وحصاد النيل الأخضر',
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], {type: 'application/json'})
  );
  form.append('file', blob, safeName);

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      response.status === 401
        ? 'انتهت صلاحية جلسة Google، يرجى إعادة تسجيل الدخول.'
        : `تعذّر حفظ الملف في Google Drive (${response.status}): ${errorText}`
    );
  }

  const data = (await response.json()) as {
    id: string;
    name?: string;
    mimeType?: string;
    webViewLink?: string;
    size?: string;
  };

  return {
    id: data.id,
    name: data.name || safeName,
    mimeType: data.mimeType || 'application/pdf',
    url:
      sanitizeExternalDriveUrl(data.webViewLink) ||
      `https://drive.google.com/file/d/${encodeURIComponent(data.id)}/view`,
    sizeBytes: data.size ? Number(data.size) : blob.size,
    pickedAt: new Date().toISOString(),
  };
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok && response.status !== 404) {
    throw new Error(
      response.status === 401
        ? 'انتهت صلاحية جلسة Google، يرجى إعادة تسجيل الدخول.'
        : `تعذّر حذف الملف من Google Drive (${response.status}).`
    );
  }
}
