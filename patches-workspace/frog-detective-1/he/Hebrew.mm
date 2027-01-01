#import <AppKit/AppKit.h>
#include <dlfcn.h>
typedef void* P;
#define API(n,r,...) auto n=(r(*)(__VA_ARGS__))dlsym(h,"il2cpp_" #n); if(!n)return;
static NSSound *voice;
static void play(NSArray *clip){
 NSString *name = clip[0];
 NSString *path = [@(getenv("DUB")) stringByAppendingPathComponent:name];
 NSFileHandle *file = [NSFileHandle fileHandleForReadingAtPath:path];
 [file seekToFileOffset:[clip[1] unsignedLongLongValue]];
 NSData *data = [file readDataOfLength:[clip[2] unsignedIntegerValue]];
 [file closeFile];
 [voice stop];
 voice=[[NSSound alloc] initWithData:data];
 NSLog(@"DUB %@ play=%d duration=%f",name,[voice play],voice.duration);
}
static NSString *norm(NSString *x){
 NSString *u=[x stringByReplacingOccurrencesOfString:@"<[^>]*>" withString:@"" options:NSRegularExpressionSearch range:NSMakeRange(0,x.length)];
 u=u.lowercaseString;
 return [u stringByReplacingOccurrencesOfString:@"[^a-z0-9א-ת-]" withString:@"" options:NSRegularExpressionSearch range:NSMakeRange(0,u.length)];
}
static NSString *rev(NSString *x){
 NSMutableString *s=[NSMutableString string];
 for(NSInteger i=x.length-1;i>=0;i--)[s appendFormat:@"%C",[x characterAtIndex:i]];
 return s;
}
static NSInteger match(NSArray *seen){
 static NSArray *map;
 static NSInteger prev=-1;
 static NSMutableDictionary *lookup;
 if(!map){
 map=[NSJSONSerialization JSONObjectWithData:[NSData dataWithContentsOfFile:[@(getenv("DUB")) stringByAppendingPathComponent:@"dialogue.json"]] options:0 error:nil];
 lookup=[NSMutableDictionary dictionary];
 for(NSArray *row in map){
 // The font atlas encodes pointed letters and right-to-left dialogue separately.
 NSArray *rendered = row[5];
 NSString *key = [NSString stringWithFormat:@"%@|%@",norm(rendered[0]),norm(rendered[1])];
 if(!lookup[key]) lookup[key] = [NSMutableArray array];
 [lookup[key] addObject:row];
 for(int j=0;j<2;j++){
 NSString *a=norm(row[1][j]),*b=norm(row[2+j]);
 for(int flip=0;flip<=j;flip++){
 NSString *key=[NSString stringWithFormat:@"%@|%@",flip?rev(a):a,flip?rev(b):b];
 if(!lookup[key])lookup[key]=[NSMutableArray array];
 [lookup[key] addObject:row];
 }
 }
 }
 }
 NSCountedSet *tokens=[NSCountedSet set];
 for(NSString *s in seen)[tokens addObject:norm(s)];
 NSArray *best=nil;NSInteger score=NSIntegerMax;
 static NSInteger prior=-1;
 for(NSString *a in tokens)for(NSString *b in tokens){
 if(!b.length||([a isEqualToString:b]&&[tokens countForObject:a]<2))continue;
 for(NSArray *row in lookup[[NSString stringWithFormat:@"%@|%@",a,b]]){
 NSInteger i=[row[0] integerValue];
 NSInteger distance=labs(i-prior-1);
 if(i==prev)distance=-1;
 if(distance<score){score=distance;best=row;}
 }
 }
 NSInteger now=best?[best[0] integerValue]:-1;
 if(now!=prev){
 [voice stop];
 if(best){prior=now;

 if([best[4] isKindOfClass:NSArray.class])play(best[4]);

 }
 prev=now;
 }

return now;
}

static void tick(){
 P h=dlopen("GameAssembly.dylib",RTLD_NOLOAD|RTLD_NOW);
 if(!h)h=dlopen(getenv("GA"),RTLD_NOLOAD|RTLD_NOW);
 if(!h)return;
 dlclose(h);
 API(domain_get,P) API(domain_get_assemblies,P*,P,size_t*) API(assembly_get_image,P,P)
 API(class_from_name,P,P,const char*,const char*) API(class_get_method_from_name,P,P,const char*,int)
 API(class_get_type,P,P) API(type_get_object,P,P) API(runtime_invoke,P,P,P,P*,P*)
 P domain=domain_get();if(!domain)return;
 static P tmp,obj,find,get,type;
 if(!type){
 size_t count=0; P *a=domain_get_assemblies(domain,&count);
 for(int i=0;i<count;i++){
 P im=assembly_get_image(a[i]);
 if(!tmp)tmp=class_from_name(im,"TMPro","TMP_Text");
 if(!obj)obj=class_from_name(im,"UnityEngine","Object");
 }
 if(!tmp||!obj)return;
 find=class_get_method_from_name(obj,"FindObjectsOfType",1);
 get=class_get_method_from_name(tmp,"get_text",0);
 if(!find||!get)return;
 type=type_get_object(class_get_type(tmp));
 NSLog(@"DUB ready");
 }
 P err=nullptr,args[]={type};
 P *arr=(P*)runtime_invoke(find,nullptr,args,&err);if(!arr||err)return;
 NSMutableArray *seen=[NSMutableArray array];
 for(long i=0;i<(long)arr[3];i++){
 char *s=(char*)runtime_invoke(get,arr[4+i],nullptr,&err);if(!s||err)continue;
 NSString *v=[NSString stringWithCharacters:(unichar*)(s+20) length:*(int*)(s+16)];
 if(v.length)[seen addObject:v];
 }
 static NSArray *last;
 if([last isEqual:seen])return;
 last=seen; NSLog(@"DUB texts %@",[seen componentsJoinedByString:@"|"]);
 match(seen);
}
__attribute__((constructor)) static void start(){
 if(!getenv("DUB"))return;
 dispatch_after(dispatch_time(DISPATCH_TIME_NOW,4*NSEC_PER_SEC),dispatch_get_main_queue(),^{
 [NSTimer scheduledTimerWithTimeInterval:.065 repeats:YES block:^(NSTimer*){tick();}];
 });
}

