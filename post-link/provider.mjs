// SPDX-License-Identifier: AGPL-3.0-only
const services = new Set(['twitter','linkedin','instagram','youtube','threads','facebook']);
export const supported = service => services.has(service);
export function makeInput(post, channel, now=Date.now()) {
  if (!supported(channel.service) || channel.isDisconnected || channel.isLocked || channel.isQueuePaused) throw Error('Channel unavailable or paused');
  const text = String(post.text ?? '').trim();
  const due = Date.parse(post.dueAt);
  if (!Number.isFinite(due) || due <= now + 60000) throw Error('Choose a time at least one minute in the future');
  const kind = post.assetKind;
  const asset = String(post.assetId ?? '').trim();
  if (asset && !['image','video'].includes(kind)) throw Error('Choose an image or video asset');
  if (!text && !asset) throw Error('Add content');
  if (channel.service === 'instagram' && !asset) throw Error('Instagram requires media');
  if (channel.service === 'youtube' && (!asset || kind !== 'video' || !String(post.title ?? '').trim() || typeof post.madeForKids !== 'boolean')) throw Error('YouTube requires a video asset, title and audience selection');
  const input = { text, channelId: channel.id, schedulingType: 'automatic', mode:'customScheduled', dueAt: new Date(due).toISOString() };
  if (asset) input.assets = [{[kind]:{id:asset}}];
  if (channel.service === 'youtube') input.metadata = {youtube:{title:String(post.title).trim(),categoryId:'22',madeForKids:post.madeForKids}};
  return input;
}
export function bufferClient(key, transport=fetch) {
  if (!key) throw Error('Set BUFFER_API_KEY in the server environment');
  async function graphql(query,variables={}) {
    const res=await transport('https://api.buffer.com',{method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(25000)});
    if(!res.ok) throw Error('Buffer HTTP '+res.status);
    const json=await res.json();
    if(json.errors?.length) throw Error(json.errors.map(x=>x.message).join('; '));
    if(!json.data) throw Error('Missing Buffer response');
    return json.data;
  }
  return {
    async channels(){
      const data=await graphql('query { account { organizations { id } } }');
      const result=[];
      for(const org of data.account.organizations){
        const page=await graphql('query ($id: OrganizationId!) { channels(input:{organizationId:$id}) { id name displayName service isDisconnected isLocked isQueuePaused } }',{id:org.id});
        result.push(...page.channels.filter(x=>supported(x.service)));
      }
      return result;
    },
    async schedule(input){
      const data=await graphql('mutation ($input: CreatePostInput!) { createPost(input:$input) { ... on PostActionSuccess { post { id dueAt status } } ... on MutationError { message } } }',{input});
      if(!data.createPost?.post?.id) {const e=Error(data.createPost?.message || 'Unrecognized response');e.rejected=Boolean(data.createPost?.message);throw e;}
      return data.createPost.post;
    }
  };
}
