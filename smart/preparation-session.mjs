// Network work runs outside the shared lock. Each journal update compares the
// complete session read under the request lock, then commits before dispatch.
export async function preparationSession(initial, {locked, read, write, validate}, run) {
  let expected=JSON.stringify(initial);
  const save=async value=>locked(async()=>{
    const current=await read();
    if(!current||JSON.stringify(current)!==expected)
      throw Error('Wallet or preparation changed. Check the existing preparation before trying again.');
    await validate(current,value);
    await write(value);
    expected=JSON.stringify(value);
  });
  return run(structuredClone(initial),save);
}
