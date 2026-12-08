// Test-only preloader: never loaded by npm start. Prevent all outbound fetches.
globalThis.fetch=async (url,opts)=>{
 const m=String(url).match(/^https:\/\/eitaayar\.ir\/api\/([^/]+)\/(getMe|sendMessage|sendFile|sendDocument)$/);
 if(!m)throw Error('Unexpected outbound request in test');
 const secret=decodeURIComponent(m[1]),method=m[2];
 if(secret==='invalid-token')return Response.json({ok:false,description:'Rejected '+secret});
 if(secret==='timeout-token')throw new Error('test network timeout');
 if(method==='getMe')return Response.json({ok:true,result:{id:42,username:'mock_account',first_name:'Mock',extra:secret}});
 if(opts.body.get('text')==='reject')return Response.json({ok:false,description:'Rejected '+secret});
 if(opts.body.get('text')==='invalid')return new Response('not json');
 if(['sendFile','sendDocument'].includes(method)&&!(opts.body instanceof FormData))throw Error('not multipart');
 return Response.json({ok:true,result:{message_id:123,echo:secret,method}});
};
