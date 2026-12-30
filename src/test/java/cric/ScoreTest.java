package cric;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class ScoreTest {
    @Test void wide(){assertEquals(new Score(8,1,3),Score.of("1xW6"));}
    @Test void chase(){assertTrue(Score.of("46").finished(9,2));}
    @Test void allOut(){assertTrue(Score.of("W".repeat(10)).finished(20,4));}
    @Test void lastBall(){
        assertFalse(Score.of("11111x").finished(9,1));
        assertTrue(Score.of("11111x0").finished(9,1));
    }
}
