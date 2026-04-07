
/**
 * Reads text from various file formats.
 */
export const readFileAsText = async (file: File): Promise<string> => {
  const extension = file.name.split('.').pop()?.toLowerCase();

  if (extension === 'txt') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = (e) => reject(e);
      reader.readAsText(file);
    });
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (!content) {
         resolve("This file format requires advanced parsing. For best results, please upload a .txt file containing Devanagari or Tirhuta text.");
      } else {
         resolve(content);
      }
    };
    reader.onerror = (e) => reject(e);
    reader.readAsText(file);
  });
};

const internalSaveAs = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const downloadAsTxt = (text: string, filename: string) => {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  internalSaveAs(blob, `${filename}.txt`);
};

export const downloadAsDoc = (text: string, filename: string) => {
  const content = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <title>Transliterated Document</title>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tirhuta&family=Noto+Sans+Devanagari&display=swap" rel="stylesheet">
      <style>
        body { font-family: 'Noto Sans Tirhuta', 'Noto Sans Devanagari', sans-serif; }
        .content { font-size: 14pt; line-height: 1.5; text-rendering: optimizeLegibility; }
      </style>
    </head>
    <body>
      <div class="content">${text.replace(/\n/g, '<br/>')}</div>
      <p style="font-size: 8pt; color: #666; margin-top: 50px;">
        Note: To view this document correctly offline in Word, ensure you have 'Noto Sans Tirhuta' font installed.
      </p>
    </body>
    </html>
  `;
  const blob = new Blob([content], { type: 'application/msword' });
  internalSaveAs(blob, `${filename}.doc`);
};

export const downloadAsPdf = (text: string, filename: string, isHandwritten: boolean = false) => {
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="mai">
        <head>
          <meta charset="utf-8">
          <title>${filename}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
          <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tirhuta&family=Noto+Sans+Devanagari&family=Kalam:wght@400;700&display=swap" rel="stylesheet">
          <style>
            @page { margin: 2cm; }
            body { 
              font-family: ${isHandwritten ? "'Kalam', 'Noto Sans Tirhuta', 'Noto Sans Devanagari', cursive !important" : "'Noto Sans Tirhuta', 'Noto Sans Devanagari', sans-serif !important"}; 
              padding: 20px; 
              line-height: 1.8; 
              color: ${isHandwritten ? '#1e40af' : '#000'};
              background: ${isHandwritten ? '#fffaf3' : '#fff'};
              text-rendering: optimizeLegibility;
              -webkit-font-smoothing: antialiased;
            }
            pre { 
              white-space: pre-wrap; 
              word-wrap: break-word; 
              font-size: ${isHandwritten ? '24px' : '20px'}; 
              font-family: inherit;
              margin: 0;
            }
            @media print {
              body, pre { 
                font-family: ${isHandwritten ? "'Kalam', 'Noto Sans Tirhuta', 'Noto Sans Devanagari', cursive !important" : "'Noto Sans Tirhuta', 'Noto Sans Devanagari', sans-serif !important"}; 
              }
            }
          </style>
        </head>
        <body>
          <pre>${text}</pre>
        </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const printWindow = window.open(url, '_blank');

    if (printWindow) {
        const checkFontsAndPrint = () => {
            if ((printWindow as any).document.fonts) {
                (printWindow as any).document.fonts.ready.then(() => {
                    setTimeout(() => {
                        printWindow.print();
                    }, 800);
                });
            } else {
                setTimeout(() => {
                    printWindow.print();
                }, 2000);
            }
        };

        printWindow.onload = checkFontsAndPrint;
        setTimeout(checkFontsAndPrint, 2500);
    }
};
