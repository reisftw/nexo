(function(){
  var style=document.createElement('link');style.rel='stylesheet';style.href='/login-image.css?v=3';document.head.appendChild(style);
  async function mount(){
    var form=document.querySelector('.auth-card form');if(!form||document.querySelector('[data-google-login]'))return;
    try{var response=await fetch('/api/auth/google/config');var config=await response.json();if(!config.enabled)return;
      var button=document.createElement('button');button.type='button';button.dataset.googleLogin='true';button.className='secondary wide google-login-button';button.textContent='Continuar com Google';
      button.addEventListener('click',async function(){try{var start=await fetch('/api/auth/google/start');var body=await start.json();if(!start.ok)throw new Error(body.error||'GOOGLE_OAUTH_NOT_CONFIGURED');alert(body.message||'Configure as credenciais OAuth do Google no ambiente NEXO.');}catch(error){alert('Login com Google ainda não está configurado no servidor.');}});
      form.parentNode.insertBefore(button,form.nextSibling);
    }catch(_error){}
  }
  new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true});mount();
})();
