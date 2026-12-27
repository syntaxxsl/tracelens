import { useCallback, useState } from 'react';
import { Landing } from './components/Landing';
import { Workspace } from './components/Workspace';
import { createSampleHar } from './data/sampleHar';
import type { LoadedDataset } from './types/har';
import { HarParseError, parseHar } from './utils/harParser';

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
const ALLOWED_FILE_NAME = /\.(har|json)$/i;

function messageFor(error: unknown): string {
  if (error instanceof HarParseError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'The file could not be read. Check that it is a valid HAR export and try again.';
}

export default function App() {
  const [dataset, setDataset] = useState<LoadedDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLoadSample = useCallback(() => {
    setError(null);
    try {
      const traffic = parseHar(createSampleHar());
      setDataset({ traffic, fileName: 'vulnerable-sample.har', source: 'sample' });
    } catch (caught) {
      setError(messageFor(caught));
    }
  }, []);

  const handleFileSelected = useCallback(async (file: File) => {
    if (!ALLOWED_FILE_NAME.test(file.name)) {
      setError(`Unsupported file type: "${file.name}". Choose a .har or .json export.`);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('This file is larger than 50 MB. Export a smaller capture and try again.');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const text = await file.text();
      const traffic = parseHar(text);
      setDataset({ traffic, fileName: file.name, source: 'file' });
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleFileSelectedVoid = useCallback(
    (file: File) => {
      void handleFileSelected(file);
    },
    [handleFileSelected],
  );

  const handleClear = useCallback(() => {
    setDataset(null);
    setError(null);
  }, []);

  const handleDismissError = useCallback(() => setError(null), []);

  if (dataset) {
    return <Workspace dataset={dataset} onClear={handleClear} />;
  }

  return (
    <Landing
      onFileSelected={handleFileSelectedVoid}
      onLoadSample={handleLoadSample}
      isLoading={isLoading}
      error={error}
      onDismissError={handleDismissError}
    />
  );
}
