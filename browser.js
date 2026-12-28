window.previewCache={
 read(key){return localStorage.getItem('studio-1-'+key)},
 write(key,value){localStorage.setItem('studio-1-'+key,value)}
}
