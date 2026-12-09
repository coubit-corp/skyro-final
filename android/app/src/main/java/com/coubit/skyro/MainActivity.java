package com.coubit.skyro;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Tela inteira (atrás da barra de status); o app desconta as áreas seguras no CSS
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
    }
}
