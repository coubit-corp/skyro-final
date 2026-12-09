package com.coubit.skyro;

import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** Maior aumento de texto aceito (em %). Acima disso, botões e cartões do app se desmontam. */
    private static final int MAX_TEXT_ZOOM = 115;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Tela inteira (atrás da barra de status); o app desconta as áreas seguras no CSS
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);

        // A WebView aplica o "Tamanho da fonte" do Android por cima do layout. Respeita
        // um aumento moderado e limita o resto, para o texto não estourar as telas.
        WebSettings settings = getBridge().getWebView().getSettings();
        int zoom = Math.round(getResources().getConfiguration().fontScale * 100);
        settings.setTextZoom(Math.max(100, Math.min(zoom, MAX_TEXT_ZOOM)));
    }
}
