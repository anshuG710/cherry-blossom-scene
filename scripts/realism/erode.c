// Fluvial and droplet erosion for the distant mountains. Called by build-mountains.py.
#include <stdlib.h>
#include <math.h>
#include <string.h>
static unsigned int S=7919u;
static float rnd(void){S^=S<<13;S^=S>>17;S^=S<<5;return (float)(S&0xffffff)/16777216.f;}

// Implicit stream-power erosion (Braun & Willett 2013): uplift against K*area^m*slope.
// Cells with fixed!=0 are base level, so every valley drains to the river plain.
void streampower(float*h,const float*up,const unsigned char*fixed,int n,float dx,float k,float m,float dt,int iters,float diffuse){
  int N=n*n;int*rec=malloc(4*N),*nd=malloc(4*N),*ds=malloc(4*(N+1)),*don=malloc(4*N),*st=malloc(4*N),*stk=malloc(4*N);
  float*A=malloc(4*N),*len=malloc(4*N),*tmp=malloc(4*N);
  int ox[8]={1,-1,0,0,1,1,-1,-1},oy[8]={0,0,1,-1,1,-1,1,-1};
  for(int it=0;it<iters;it++){
    #pragma omp parallel for
    for(int y=0;y<n;y++)for(int x=0;x<n;x++){int i=y*n+x;rec[i]=i;len[i]=dx;
      if(fixed[i]||x==0||y==0||x==n-1||y==n-1)continue;
      float best=0;for(int d=0;d<8;d++){int j=(y+oy[d])*n+x+ox[d];float l=d<4?dx:dx*1.41421356f,s=(h[i]-h[j])/l;if(s>best){best=s;rec[i]=j;len[i]=l;}}}
    memset(nd,0,4*N);for(int i=0;i<N;i++)nd[rec[i]]++;
    ds[0]=0;for(int i=0;i<N;i++)ds[i+1]=ds[i]+nd[i];
    memcpy(tmp,ds,4*N);int*w=(int*)tmp;for(int i=0;i<N;i++)don[w[rec[i]]++]=i;
    int c=0;for(int i=0;i<N;i++)if(rec[i]==i){int t=0;stk[t++]=i;while(t){int j=stk[--t];st[c++]=j;for(int q=ds[j];q<ds[j+1];q++)if(don[q]!=j)stk[t++]=don[q];}}
    for(int i=0;i<N;i++)A[i]=dx*dx;
    for(int q=c-1;q>=0;q--){int i=st[q];if(rec[i]!=i)A[rec[i]]+=A[i];}
    for(int i=0;i<N;i++)if(!fixed[i])h[i]+=up[i]*dt;
    for(int q=0;q<c;q++){int i=st[q],r=rec[i];if(r==i)continue;float f=k*powf(A[i],m)*dt/len[i];h[i]=(h[i]+f*h[r])/(1+f);}
    if(diffuse>0){memcpy(tmp,h,4*N);
      #pragma omp parallel for
      for(int y=1;y<n-1;y++)for(int x=1;x<n-1;x++){int i=y*n+x;if(!fixed[i])h[i]+=diffuse*(tmp[i-1]+tmp[i+1]+tmp[i-n]+tmp[i+n]-4*tmp[i]);}}
  }
  free(rec);free(nd);free(ds);free(don);free(st);free(stk);free(A);free(len);free(tmp);
}

static void grad(const float*h,int n,float px,float py,float*H,float*gx,float*gy){
  int x=(int)px,y=(int)py;float u=px-x,v=py-y;const float*p=h+y*n+x;float a=p[0],b=p[1],c=p[n],d=p[n+1];
  *gx=(b-a)*(1-v)+(d-c)*v;*gy=(c-a)*(1-u)+(d-b)*u;*H=a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v;}

// Rain droplets carve fine gullies and drop sediment fans. `wear` returns the net carved depth.
void droplets(float*h,float*wear,const float*mask,int n,int count,int life,float inertia,float capacity,float erode,float deposit,float evap,int radius){
  for(int q=0;q<count;q++){
    float px=2+rnd()*(n-5),py=2+rnd()*(n-5);if(mask[(int)py*n+(int)px]<rnd())continue;
    float dx=0,dy=0,v=1,w=1,s=0;
    for(int t=0;t<life;t++){
      int x=(int)px,y=(int)py;float u=px-x,z=py-y,H,gx,gy;grad(h,n,px,py,&H,&gx,&gy);
      dx=dx*inertia-gx*(1-inertia);dy=dy*inertia-gy*(1-inertia);float l=sqrtf(dx*dx+dy*dy);if(l<1e-6f)break;dx/=l;dy/=l;
      px+=dx;py+=dy;if(px<2||py<2||px>n-4||py>n-4)break;
      float H2,a,b;grad(h,n,px,py,&H2,&a,&b);float dh=H2-H,cap=fmaxf(-dh,.004f)*v*w*capacity;int i=y*n+x;float mk=mask[i];
      if(s>cap||dh>0){float d=fminf(dh>0?fminf(dh,s):(s-cap)*deposit,.12f);s-=d;d*=mk;
        h[i]+=d*(1-u)*(1-z);h[i+1]+=d*u*(1-z);h[i+n]+=d*(1-u)*z;h[i+n+1]+=d*u*z;wear[i]-=d;}
      else{float d=fminf(fminf((cap-s)*erode,-dh*.5f),.06f);float sum=0,wt[121];int k=0;
        for(int yy=-radius;yy<=radius;yy++)for(int xx=-radius;xx<=radius;xx++){float r=radius+.5f-sqrtf((xx-u)*(xx-u)+(yy-z)*(yy-z));wt[k]=r>0?r:0;sum+=wt[k++];}
        k=0;for(int yy=-radius;yy<=radius;yy++)for(int xx=-radius;xx<=radius;xx++){int X=x+xx,Y=y+yy;float e=wt[k++]/sum*d*mk;if(X<0||Y<0||X>=n||Y>=n)continue;h[Y*n+X]-=e;wear[Y*n+X]+=e;}
        s+=d;}
      v=fminf(3.5f,sqrtf(fmaxf(0,v*v-dh*2)));w*=1-evap;
    }
  }
}
