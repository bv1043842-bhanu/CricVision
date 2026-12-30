package cric;

public record Score(int runs,int wickets,int balls) {
    public static Score of(String events) {
        int r=0,w=0,b=0;
        for(char c:events.toCharArray()){
            if(c=='x'){ r++; continue; }
            if(c=='W') w++;
            else r+=c-'0';
            b++;
        }
        return new Score(r,w,b);
    }
    public boolean finished(int target,int overs){
        return runs>=target || wickets>=10 || balls>=6*overs;
    }
}
