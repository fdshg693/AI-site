// EventBridge Scheduler から 6 時間ごとに呼ばれ、data/models.json を S3 に書く。
// 取得に失敗したとき・件数が極端に少ないときは上書きせずに例外を投げる（古いデータを出し続ける）。
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { DEFAULT_MIN_MODELS, prepareSnapshot } from './refresh';

const s3 = new S3Client({});

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`missing environment variable: ${name}`);
  return value;
}

export async function handler(): Promise<{ models: number; fetchedAt: string; key: string }> {
  const bucket = requiredEnv('SNAPSHOT_BUCKET');
  const key = process.env.SNAPSHOT_KEY || 'data/models.json';
  const cacheControl = process.env.SNAPSHOT_CACHE_CONTROL || 'public, max-age=300';
  const minModels = Number(process.env.MIN_MODELS) || DEFAULT_MIN_MODELS;

  const result = await prepareSnapshot({ minModels });
  if (!result.ok) {
    console.error(JSON.stringify({ level: 'error', message: 'snapshot not written', reason: result.reason }));
    throw new Error(`snapshot not written: ${result.reason}`);
  }

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: result.body,
      ContentType: 'application/json; charset=utf-8',
      CacheControl: cacheControl,
    }),
  );
  const summary = { models: result.snapshot.models.length, fetchedAt: result.snapshot.fetchedAt, key };
  console.log(JSON.stringify({ level: 'info', message: 'snapshot written', ...summary }));
  return summary;
}
