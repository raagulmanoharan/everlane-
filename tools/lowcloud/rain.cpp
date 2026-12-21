// Offline windscreen pass. Compile with c++ -std=c++17 -O3 -fopenmp.
// Input: pack.mjs (Cycles colour, focal planes, depth and articulated meshes).
// Output: RGB24 at 24 fps to ffmpeg. No simulation code ships to the browser.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <random>
#include <vector>
using std::min;
using std::max;
using std::vector;
constexpr float pi=3.14159265f, duration=10.f, stroke=1.43f;
constexpr float sweeps[]={.75f,5.625f};
constexpr int poses=81;
using byte=unsigned char;
struct P {float x,y;};
struct C {
    float r,g,b;
    C operator+(C v)const{return {r+v.r,g+v.g,b+v.b};}
    C operator-(C v)const{return {r-v.r,g-v.g,b-v.b};}
    C operator*(float k)const{return {r*k,g*k,b*k};}
};
struct Face {float v[12];};
struct Arm {P lips[2][13]; vector<Face> body;};
struct Drop {float x,y,r,aspect,drift,born,life,seed,speed;};
struct Coverage {float angle=-1,travel=0;};
int w,h,n,triangles;
Arm pose[poses];
vector<float> depth,heightMap,edge,lightning;
vector<C> colour[5],frame,glass;
vector<Coverage> coverage;
vector<byte> pixels;
int xy(int x,int y){return x+w*y;}
float sat(float x){return min(1.f,max(x,0.f));}
float sq(float x){return x*x;}
float mix(float a,float b,float t){return a+(b-a)*t;}
C mix(C a,C b,float t){return a+(b-a)*t;}
float smooth(float t){t=sat(t);return t*t*(3-2*t);}
float wrap(float t){return t<0?t+duration:t;}
float gauss(float x){return std::exp(-x*x);}
float phase(float t){
    for(float s:sweeps){
        float a=(t-s)/stroke;
        if(a>0&&a<1)return .5f-.5f*std::cos(pi*(a<.535f?a/.535f:1+(a-.535f)/.465f));
    }
    return 0;
}
// Rasterize each contact strip and the mechanism in the same perspective.
// Window positions and depths already include the compound rake of the car.
template<class F> void triangle(P a,P b,P c,F visit) {
    int x0=max(0,int(std::floor(min({a.x,b.x,c.x})))),x1=min(w-1,int(max({a.x,b.x,c.x})));
    int y0=max(0,int(std::floor(min({a.y,b.y,c.y})))),y1=min(h-1,int(max({a.y,b.y,c.y})));
    float dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y,det=dx*ey-dy*ex;
    if(std::abs(det)<1e-6f)return;
    float inv=1/det;
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
        float px=x+.5f-a.x,py=y+.5f-a.y;
        float u=(px*ey-py*ex)*inv,v=(dx*py-dy*px)*inv;
        if(u>=0&&v>=0&&u+v<=1) visit(xy(x,y),u,v);
    }
}
void read(void* p,size_t size){if(fread(p,1,size,stdin)!=size)std::abort();}
void load(){
    read(&w,4);read(&h,4);read(&triangles,4);
    if(w!=1536||h!=864||triangles<=0||triangles>3000)std::abort();
    n=w*h;
    for(auto &a:pose){
        read(&a.lips,sizeof(a.lips));a.body.resize(triangles);
        read(a.body.data(),triangles*sizeof(Face));
    }
    depth.resize(n);read(depth.data(),n*4);
    for(auto &set:colour){
        set.resize(n);
        vector<byte> raw(n*3);read(raw.data(),raw.size());
        for(int i=0;i<n;i++)set[i]={float(raw[3*i]),float(raw[3*i+1]),float(raw[3*i+2])};
    }
    frame.resize(n);glass.resize(n);pixels.resize(n*3);
    coverage.resize(n);heightMap.resize(n);edge.resize(n);lightning.resize(n);
    for(int k=0;k<80;k++)for(int arm=0;arm<2;arm++){
        P *a=pose[k].lips[arm],*b=pose[k+1].lips[arm];
        for(int j=0;j<12;j++){
            triangle(a[j],b[j],a[j+1],[=](int i,float u,float v){coverage[i]={(k+u)/80,(j+v)/12};});
            triangle(b[j+1],a[j+1],b[j],[=](int i,float u,float v){coverage[i]={(k+1-u)/80,(j+1-v)/12};});
        }
    }
    for(int i=0;i<n;i++){
        int x=i%w,y=i/w;
        float u=float(x)/w,v=float(y)/h;
        // Light lives inside the cloud bank. Nearby silhouettes hardly move
        // in exposure. A small fraction reaches the hood and dashboard.
        float window=depth[i]>1.21f&&y<560;
        float mist=1-std::exp(-min(depth[i],510.f)/180.f);
        float ridge=gauss((u-.274f)*3.7f)*gauss((v-.32f)*4.1f);
        float warmth=gauss((u-.796f)*22.f)*gauss((v-.15f)*17.f);
        float far=gauss((u-.727f)*49.f)*gauss((v-.313f)*33.f);
        float opal=(warmth+.64f*far);
        float vignette=1-.24f*sq(sq((u-.5f)*1.78f)+sq((v-.46f)*1.38f));
        float air=window?mist*.54f:0;
        for(auto &set:colour){
            auto p=set[i];
            if(depth[i]<1e5f&&window){
                p=mix(p,{91,109,127},air);
            }
            float high=smooth((p.r-118)/82)*sat((p.r-p.b)*.024f);
            float cold=window?.94f:1.f;
            p={p.r*cold,p.g*(.985f-.05f*high),p.b*(.98f-.04f*high)};
            if(window){
                p=p+C{47,26,9}*opal+C{3,4,5}*smooth((p.b-12)/26);
                p=mix(p,{89,106,119},.17f*gauss((v-.464f)*22.f));
            }
            set[i]=(p+C{1,2,2})*vignette;
        }
        lightning[i]=window?(.023f+.32f*mist+.61f*ridge)*(.23f+sat(colour[1][i].b/125)):.012f;
        // The same named Wiper_A and Wiper_B contacts define the wet band.
        const auto q=coverage[i];
        if(q.angle>=0){
            float r=q.travel;
            edge[i]=.7f*gauss((1-r)*69)+.15f*gauss((.968f-r)*121)
                   +.21f*gauss((1-q.angle)*100)+.1f*gauss(r*73);
            coverage[i].angle=std::acos(1-2*sat(q.angle))/pi;
        }
    }
}
float since(float t,float angle){
    if(angle<0)return 100.f;
    float age=100;
    for(auto s:sweeps){
        float a=stroke*(.535f*angle);
        float b=stroke*(1-.465f*angle);
        age=min(age,min(wrap(t-s-a),wrap(t-s-b)));
    }
    return age;
}
vector<Drop> rain;
void makeRain(){
    std::mt19937 g(839);
    auto rnd=[&](){return float(g())/g.max();};
    for(int i=0;i<41600;i++){
        float x=w*rnd(),y=h*.664f*rnd(),r=.55f+5.7f*std::pow(rnd(),10.3f);
        float life=2.9f+6.64f*rnd();
        float speed=0;
        if(i<265){speed=44+182*rnd();r=2.9f+4*rnd();y=rnd()*h*.54f-35;}
        else if(i<670)speed=2+23*rnd();
        if(i>3000&&coverage[xy(int(x),int(y))].angle<0)life*=.66f;
        float band=sin(x*.022f+y*.008f)+.8f*sin(x*.044f-y*.013f)+.67f*cos(x*.003f+y*.075f);
        if(i>=670)r*=.87f+.205f*band;
        rain.push_back({x,y,r,.82f+(.8f+(speed? .68f:0))*rnd(),(rnd()-.5f)*.52f,rnd()*duration,life,25*rnd(),speed});
    }
}
// Refracting surface is a union of spherical caps. Slightly uneven contact
// boundaries allow adjacent drops to merge and send down a narrow tail.
void cap(float x,float y,float r,float aspect,float skew,float amp){
    if(r<=.15f||y>564||y<-24)return;
    float inv=1/r;
    int y1=min(h-2,int(y+r*aspect*1.22f)),x1=min(w-2,int(x+1.6f*r));
    for(int j=max(1,int(y-r*aspect*1.22f));j<=y1;j++){
        float dy=(j-y)*inv/aspect;
        for(int i=max(1,int(x-r*1.6f));i<=x1;i++){
            float dx=(i-x)*inv+dy*skew;
            float d=sq(dx)*(1-.3f*dy+.08f*dx)+dy*dy;
            if(d<1){
                float &at=heightMap[xy(i,j)];
                at=max(at,r*amp*(1-d)*(.86f+.21f*d));
            }
        }
    }
}
void water(float t){
    std::fill(heightMap.begin(),heightMap.end(),0);
    for(auto &d:rain){
        float age=wrap(t-d.born);
        if(age>d.life)continue;
        float r=d.r*smooth(age*17)*smooth((d.life-age)*2.8f);
        float y=d.y+age*d.speed*(.24f+age*.38f);
        if(y<-12||y>572)continue;
        auto lateral=[&](float v){return d.x+d.drift*(v-d.y)*.33f+1.7f*sin(v*.057f+d.seed)+.74f*cos(v*.147f);};
        float x=d.speed?lateral(y):d.x;
        if(x<=1||x>w-2)continue;
        int id=xy(x,max(0,int(y)));
        float wet=since(t,coverage[id].angle);
        if(wet<age)continue;
        if(d.speed>6){
            float trail=min(137.f,y-d.y);
            for(float l=r*.2f;l<trail;l+=.81f){
                float wgt=(1-l/trail);
                cap(lateral(y-l),y-l,.62f+(1.56f+.52f*sin(l*.3f+d.seed))*wgt,1.45f,0,.72f*wgt);
            }
        }
        cap(x,y,r,d.aspect,d.drift,1);
    }
}
// A 144 degree shutter integrates the moving linkages, with subpixel samples
// for the wire stays. Rubber motion here is angular, projected from the mesh.
void wipers(float t){
    bool moving=phase(t)>0;
    const int samples=moving?10:4;
    static vector<float> z(n,1e8f),weight(n);
    static vector<C> colourAt(n),acc(n);
    vector<int> touched,all;
    for(int m=0;m<samples;m++){
        float ph=phase(t+((m+.5f)/samples-.5f)*.4f/24.f)*80;
        int k=min(79,int(ph));
        float f=ph-k,ex=.22f*((m%3)-1),ey=.22f*(((m+1)%4)-1.5f);
        touched.clear();
        for(int j=0;j<triangles;j++){
            const float *a=pose[k].body[j].v,*b=pose[k+1].body[j].v;
            float q[12];for(int l=0;l<12;l++)q[l]=mix(a[l],b[l],f);
            triangle({q[0]+ex,q[1]+ey},{q[3]+ex,q[4]+ey},{q[6]+ex,q[7]+ey},[&](int i,float u,float v){
                float d=q[2]+u*(q[5]-q[2])+v*(q[8]-q[2]);
                if(d>=z[i]||depth[i]<.73f)return;
                if(z[i]>1e7f)touched.push_back(i);
                z[i]=d;
                colourAt[i]={q[9],q[10],q[11]};
            });
        }
        for(int i:touched){
            if(!weight[i])all.push_back(i);
            weight[i]+=1;acc[i]=acc[i]+colourAt[i];z[i]=1e8f;
        }
    }
    for(int i:all){
        frame[i]=frame[i]*(1-weight[i]/samples)+acc[i]*(1.f/samples);
        acc[i]={};weight[i]=0;
    }
}
float flash(float t){
    float s=t-2.62f;
    if(s<0)return 0;
    return 69.f*std::exp(-4.4f*s)+13.f*gauss((s-.21f)*14.f);
}
void photograph(float t){
    // A slow focus change from the pane to the road and back over the loop.
    float focus=1-smooth((t-.56f)/1.51f)*smooth((9.95f-t)/1.82f);
    float pulse=flash(t);
    #pragma omp parallel for
    for(int i=0;i<n;i++){
        float depthM=depth[i];
        float blur=depthM<1.24f?(.24f+.54f*(1-focus)):min(1.f,.12f+focus*.87f);
        C c=mix(colour[0][i],colour[1][i],blur);
        if(depthM>1.24f){
            float age=since(t,coverage[i].angle);
            float film=min(.86f,age*.14f)+.45f*edge[i];
            float smudge=film*(.29f+focus*.27f)+.028f;
            c=mix(c,colour[2][i],smudge);
            c=mix(c,colour[3][i],.43f*focus+.07f*film);
            c=mix(c,colour[4][i],.047f*film);
            // A thin wet lip forms just beyond the rubber contact.
            float line=edge[i]*(.54f+.18f*std::sin(coverage[i].angle*73));
            c=c+C{18,21,24}*line;
            c=c+C{3.8f,5.f,6.2f}*film;
        }
        frame[i]=c+C{.72f,.88f,1.f}*(lightning[i]*pulse);
    }
    wipers(t);
    water(t);
    // A drop inverts its environment with the brightest grazing highlight
    // near its foot. Neighbouring caps share a normal field.
    #pragma omp parallel for
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
        int i=xy(x,y);
        glass[i]={};
        if(x<1||y<1||x>=w-1||y>562||depth[i]<1.21f||heightMap[i]<=0)continue;
        float dx=(heightMap[i+1]-heightMap[i-1])*.5f;
        float dy=(heightMap[i+w]-heightMap[i-w])*.5f;
        float scale=.70f/std::sqrt(.42f+dx*dx+dy*dy);
        dx*=scale;dy*=scale;
        float rr=sat((dx*dx+dy*dy)*2.05f);
        int u=std::clamp(int(x+dx*w*.16f),0,w-1);
        int v=std::clamp(int(y+dy*h*.45f),0,h-1);
        float sky=smooth(.45f-1.08f*dy);
        float hot=1.f/(1.f+65*sq(dx-.09f)+64*sq(dy+.54f));
        float pin=1.f/(1.f+150*sq(dx+.26f)+104*sq(dy-.48f));
        float along=smooth((float(x)/w-.52f)*3.1f)*smooth((.95f-float(x)/w)*7.f);
        C rim=mix({181,216,246},{245,166,80},along);
        C refracted=colour[1][xy(u,v)]*.43f+C{44,54,67}*(.06f+sky);
        float shine=.54f+.49f*sat(frame[i].b/108.f)+.23f*along;
        C light=rim*(.85f*hot+.25f*pin+.11f*sky*rr)*shine;
        C wet=refracted*(1-.67f*rr)+light;
        glass[i]=(wet-frame[i])*((.69f+.19f*focus)*sat(heightMap[i]*2.95f));
    }
    // Focus-dependent circle of confusion on the glass. The exterior was
    // integrated separately, so rain never sticks to the mirror or gauges.
    #pragma omp parallel for
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
        int i=xy(x,y);
        C c=frame[i];
        if(y>1&&y<563&&x>1&&x<w-2&&depth[i]>1.20f){
            C near=glass[i]*.32f+(glass[i-w]+glass[i+w]+glass[i-1]+glass[i+1])*.17f;
            C far=near*.21f+(glass[i-1-w]+glass[i-1+w]+glass[i+1-w]+glass[i+1+w])*.1075f
              +(glass[i-2]+glass[i+2]+glass[i-w*2]+glass[i+w*2])*.09f;
            c=c+mix(far,near,focus);
        }
        pixels[3*i]=byte(std::clamp(c.r+.5f,0.f,255.f));
        pixels[3*i+1]=byte(std::clamp(c.g+.5f,0.f,255.f));
        pixels[3*i+2]=byte(std::clamp(c.b+.5f,0.f,255.f));
    }
    if(fwrite(pixels.data(),1,3*n,stdout)!=size_t(3*n))std::abort();
}
int main(int argc,char** argv){
    load();makeRain();
    if(argc>1){
        for(int j=1;j<argc;j++)photograph(float(atof(argv[j])));
    }else for(int f=0;f<240;f++) photograph(f/24.f);
}
