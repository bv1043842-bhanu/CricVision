package cric;

import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.*;
import com.nimbusds.jwt.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import java.security.*;
import java.time.Duration;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.client.RestClient;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import static org.springframework.http.HttpStatus.*;

@SpringBootApplication
@RestController
@RequestMapping("/api")
public class CricVision implements ApplicationRunner {
    public static void main(String[] args){ SpringApplication.run(CricVision.class,args); }
    final JdbcTemplate db;
    final Feed feed;
    final byte[] key=new byte[32];
    final String password=System.getenv().getOrDefault("SCORER_PASSWORD",UUID.randomUUID().toString());
    public CricVision(JdbcTemplate db,Feed feed){
        this.db=db; this.feed=feed;
        new SecureRandom().nextBytes(key);
    }
    public void run(ApplicationArguments args){
        if(password.length()<10) throw new IllegalStateException("Use at least 10 characters");
        if(System.getenv("SCORER_PASSWORD")==null) System.out.println("Local scorer password: "+password);
        if(db.queryForObject("SELECT COUNT(*) FROM games",Integer.class)==0){
            insert("Pune","Kochi",52,6,"101420110401W01200124101W11010421110");
            insert("Mumbai","Delhi",45,5,"1142016014111024016112401");
            insert("Chennai","Bengaluru",174,20,"140112010641101W02044110120164101120W10124110104611241101101W140201101246102410114");
        }
    }
    void insert(String a,String b,int t,int o,String events){
        db.update("INSERT INTO games(batting,bowling,target,overs,events) VALUES(?,?,?,?,?)",a,b,t,o,events);
    }
    @PostMapping("/login")
    public Map<String,String> login(@RequestBody Map<String,String> body) throws Exception {
        if(!MessageDigest.isEqual(password.getBytes(),body.getOrDefault("password","").getBytes()))
            throw new ResponseStatusException(UNAUTHORIZED);
        var token=new SignedJWT(new JWSHeader(JWSAlgorithm.HS256),new JWTClaimsSet.Builder()
            .subject("scorer").expirationTime(new Date(System.currentTimeMillis()+7200000)).build());
        token.sign(new MACSigner(key));
        return Map.of("token",token.serialize());
    }
    void requireScorer(String auth){
        try{
            if(auth.startsWith("Bearer ")){
                var jwt=SignedJWT.parse(auth.substring(7));
                if(JWSAlgorithm.HS256.equals(jwt.getHeader().getAlgorithm()) && jwt.verify(new MACVerifier(key))
                  && "scorer".equals(jwt.getJWTClaimsSet().getSubject())
                  && jwt.getJWTClaimsSet().getExpirationTime().after(new Date())) return;
            }
        }catch(Exception ignored){}
        throw new ResponseStatusException(UNAUTHORIZED);
    }
    record Game(long id,String batting,String bowling,int target,int overs,String events,int revision,
                List<String> batXI,List<String> bowlXI,String assignments){}
    static List<String> names(String text){
        return text==null||text.isEmpty()?List.of():List.of(text.split("[|]"));
    }
    @GetMapping("/games")
    public List<Game> games(){
        return db.query("SELECT g.id,g.batting,g.bowling,g.target,g.overs,g.events,g.revision,s.bat_xi,s.bowl_xi,s.assignments FROM games g LEFT JOIN game_squads s ON s.game_id=g.id ORDER BY g.id DESC",
            (r,i)->new Game(r.getLong(1),r.getString(2),r.getString(3),r.getInt(4),r.getInt(5),r.getString(6),r.getInt(7),
                names(r.getString(8)),names(r.getString(9)),Objects.toString(r.getString(10),"")));
    }
    record Lineups(List<String> batXI,List<String> bowlXI,int revision){}
    String checked(List<String> players){
        if(players==null || players.size()!=11) throw new ResponseStatusException(BAD_REQUEST);
        var seen=new TreeSet<String>(String.CASE_INSENSITIVE_ORDER);
        var clean=new ArrayList<String>();
        for(String raw:players){
            String name=raw==null?"":raw.strip().replaceAll(" +"," ");
            if(!name.matches("[\\p{L}\\p{N}][\\p{L}\\p{M}\\p{N} .’'-]{0,39}")|| !seen.add(name))
                throw new ResponseStatusException(BAD_REQUEST);
            clean.add(name);
        }
        return String.join("|",clean);
    }
    void published(){
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
            public void afterCommit(){ feed.refresh(); }
        });
    }
    @PostMapping("/games/{id}/lineups")
    @Transactional
    public void lineups(@RequestHeader(value="Authorization",defaultValue="") String auth,
                        @PathVariable long id,@RequestBody Lineups lineups){
        requireScorer(auth);
        var g=get(id);
        String a=checked(lineups.batXI), b=checked(lineups.bowlXI);
        if(db.update("UPDATE games SET revision=revision+1 WHERE id=? AND revision=?",id,lineups.revision)!=1)
            throw new ResponseStatusException(CONFLICT);
        if(g.batXI.isEmpty()){
            db.update("INSERT INTO game_squads(game_id,bat_xi,bowl_xi,assignments) VALUES(?,?,?,?)",id,a,b,"");
        } else {
            db.update("UPDATE game_squads SET bat_xi=?,bowl_xi=? WHERE game_id=?",a,b,id);
        }
        published();
    }
    Game get(long id){
        return games().stream().filter(g->g.id==id).findFirst().orElseThrow(()->new ResponseStatusException(NOT_FOUND));
    }
    @PostMapping("/games")
    public void create(@RequestHeader(value="Authorization",defaultValue="") String auth,@RequestBody Game g){
        requireScorer(auth);
        if(g.batting==null||g.bowling==null||!g.batting.matches("[A-Za-z][ A-Za-z0-9-]{0,39}")||
           !g.bowling.matches("[A-Za-z][ A-Za-z0-9-]{0,39}")||g.batting.trim().equalsIgnoreCase(g.bowling.trim())
           ||g.overs<1||g.overs>50||g.target<1||g.target>1000) throw new ResponseStatusException(BAD_REQUEST);
        insert(g.batting.trim(),g.bowling.trim(),g.target,g.overs,"");
        feed.refresh();
    }
    record Action(String event,int revision,Integer bowler){}
    @PostMapping("/games/{id}")
    @Transactional
    public void change(@RequestHeader(value="Authorization",defaultValue="") String auth,
                       @PathVariable long id,@RequestBody Action action){
        requireScorer(auth);
        var g=get(id);
        String s=g.events;
        if(g.revision!=action.revision) throw new ResponseStatusException(CONFLICT);
        if("undo".equals(action.event)&&!s.isEmpty()) s=s.substring(0,s.length()-1);
        else if(action.event!=null && action.event.matches("[0123456Wx]") &&
                !Score.of(s).finished(g.target,g.overs) && s.length()<3000) s+=action.event;
        else throw new ResponseStatusException(BAD_REQUEST);
        String assigned=g.assignments;
        if(!g.bowlXI.isEmpty()){
            int balls=Score.of(g.events).balls();
            if("undo".equals(action.event)){
                int keep=s.isEmpty()?0:(Score.of(s).balls() + (s.endsWith("x")?6:5))/6;
                assigned=assigned.substring(0,Math.min(keep,assigned.length()));
            } else {
                int over=balls/6;
                if(balls%6==0 && !g.events.endsWith("x")){
                    if(action.bowler==null || action.bowler<0 || action.bowler>=11) throw new ResponseStatusException(BAD_REQUEST);
                    char code=(char)('A'+action.bowler);
                    if(over>0 && assigned.length()>=over && assigned.charAt(over-1)==code)
                        throw new ResponseStatusException(BAD_REQUEST);
                    assigned=assigned+"?".repeat(Math.max(0,over-assigned.length()))+code;
                }
            }
        }
        if(db.update("UPDATE games SET events=?,revision=revision+1 WHERE id=? AND revision=?",s,id,g.revision)!=1)
            throw new ResponseStatusException(CONFLICT);
        if(!assigned.equals(g.assignments))
            db.update("UPDATE game_squads SET assignments=? WHERE game_id=?",assigned,id);
        published();
    }
    @GetMapping("/games/{id}/summary")
    public Map<String,String> summary(@PathVariable long id){
        var g=get(id);
        var s=Score.of(g.events);
        String url=System.getenv("SUMMARY_URL");
        if(url==null) throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        var factory=new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2)); factory.setReadTimeout(Duration.ofSeconds(50));
        try{
            var result=RestClient.builder().requestFactory(factory).build().post().uri(url)
                .body(Map.of("team",g.batting,"opponent",g.bowling,"target",g.target,"runs",s.runs(),
                 "wickets",s.wickets(),"legal_balls",s.balls(),"ball_limit",6*g.overs,"finished",s.finished(g.target,g.overs)))
                .retrieve().body(String.class);
            return Map.of("summary",result);
        }catch(Exception e){ throw new ResponseStatusException(SERVICE_UNAVAILABLE); }
    }
}
