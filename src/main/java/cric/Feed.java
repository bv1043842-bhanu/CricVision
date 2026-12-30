package cric;
import java.util.concurrent.CopyOnWriteArraySet;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.*;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

@Configuration
@EnableWebSocket
public class Feed extends TextWebSocketHandler implements WebSocketConfigurer {
    private final CopyOnWriteArraySet<WebSocketSession> clients=new CopyOnWriteArraySet<>();
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry){
        registry.addHandler(this,"/live");
    }
    public void afterConnectionEstablished(WebSocketSession s){ clients.add(s); }
    public void afterConnectionClosed(WebSocketSession s,CloseStatus status){ clients.remove(s); }
    synchronized void refresh(){
        for(var s:clients) try {s.sendMessage(new TextMessage("refresh"));}
        catch(Exception e){clients.remove(s);}
    }
}
