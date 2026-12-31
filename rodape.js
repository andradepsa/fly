/* Rodape unico Fly (Paulo 2026-12-31): um arquivinho chamado pelas paginas.
   Mudar aqui vale para todas. So onde ja tem rodape: <footer data-rodape></footer> */
(function(){
  var p=location.pathname.replace(/^\//,'');
  if(p.indexOf('d-fly/')===0)p='fly/'+p.slice(6);
  if(p===''||p==='fly'||p==='fly/')p='fly/index.html';
  else if(p.slice(-1)==='/')p+='index.html';
  else if(p.indexOf('fly/')!==0)p='fly/'+p;
  var link='style="color:#fbe8c4;text-decoration:none;border:1px solid rgba(232,200,143,.5);border-radius:999px;padding:6px 15px"';
  var html='<div style="color:#fff;font-size:18px"><strong style="color:#fbe8c4">\uD83E\uDEB0 Dragonfly</strong></div>'
    +'<div style="margin-top:4px;color:#b9c2d0;font-size:13px">Paulo S\u00e9rgio de Andrade</div>'
    +'<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:18px auto 12px;max-width:920px">'
    +'<a '+link+' href="https://orcid.org/0009-0007-6299-2008">ORCID</a>'
    +'<a '+link+' href="https://andradepsa.github.io/MATEMATICO10/">Matem\u00e1tico 10</a>'
    +'<a '+link+' href="https://busca-cv-lattes.cnpq.br/curriculo/7286865766488458">Lattes</a>'
    +'<a '+link+' href="https://andradepsa.github.io/dragon/">Dragon History</a></div>'
    +'<div style="font-size:12px;color:#93a1b5;font-family:monospace">Page ID: '+p+'</div>'
    +'<div style="font-size:12.5px;color:#93a1b5;margin-top:4px">Easy address: <a style="color:#e8c88f;text-decoration:none" href="https://fly10.pages.dev/">fly10.pages.dev</a></div>';
  var els=document.querySelectorAll('footer[data-rodape]');
  for(var i=0;i<els.length;i++){
    els[i].setAttribute('style','background:linear-gradient(180deg,#16233f,#0b0e17);color:#e8e6df;text-align:center;padding:34px 20px 28px;margin-top:36px;border-radius:16px;font-family:Arial,sans-serif;line-height:1.6');
    els[i].innerHTML=html;
  }
})();
