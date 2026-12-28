// Wait only for lock acquisition; never rerun the protected operation.
export async function acquireRequestLock(client,{timeoutMs=3000,intervalMs=100,now=Date.now,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 const deadline=now()+timeoutMs;
 for(;;){
  const {rows}=await client.query('SELECT pg_try_advisory_lock(470019, 4319) AS acquired');
  if(rows[0]?.acquired)return true;
  const remaining=deadline-now();if(remaining<=0)return false;
  await sleep(Math.min(intervalMs,remaining));
 }
}
