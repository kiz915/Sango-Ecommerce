package com.sangofiora.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sangofiora.backend.model.Enquiry;
import com.sangofiora.backend.model.Product;
import com.sangofiora.backend.repository.EnquiryRepository;
import com.sangofiora.backend.repository.ProductRepository;
import com.sun.net.httpserver.HttpServer;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.Table;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.ByteArrayInputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.concurrent.ConcurrentSkipListMap;
import java.util.stream.Collectors;
import java.util.zip.GZIPInputStream;

import static org.junit.jupiter.api.Assertions.*;

/** The daily copy, with a stand-in for Supabase Storage. */
@SpringBootTest
class BackupServiceTest {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final NavigableMap<String, byte[]> files = new ConcurrentSkipListMap<>();
    /** null: the bucket does not exist */
    private static volatile Boolean open;
    private static volatile boolean down;
    private static HttpServer server;

    @Autowired private BackupService backups;
    @Autowired private EnquiryRepository enquiries;
    @Autowired private ProductRepository products;
    @Autowired private EntityManagerFactory entities;
    @Autowired private JdbcTemplate db;

    @DynamicPropertySource
    static void setup(DynamicPropertyRegistry registry) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/storage/v1", ex -> {
            String what = ex.getRequestMethod() + " " + ex.getRequestURI().getPath().substring(11);
            byte[] in = ex.getRequestBody().readAllBytes();
            int code = 200;
            String out = "{}";
            if (down || !"Bearer service".equals(ex.getRequestHeaders().getFirst("Authorization"))) code = 503;
            else if (what.equals("GET /bucket/backups")) {
                if (open == null) code = 400;
                else out = "{\"public\":" + open + "}";
            } else if (what.equals("POST /bucket")) open = JSON.readTree(in).path("public").asBoolean();
            else if (what.equals("POST /object/list/backups")) {
                out = JSON.writeValueAsString(files.descendingKeySet().stream().map(n -> Map.of("name", n)).toList());
            } else if (what.equals("DELETE /object/backups")) {
                for (JsonNode n : JSON.readTree(in).path("prefixes")) files.remove(n.asText());
            } else if (what.startsWith("POST /object/backups/")) files.put(what.substring(21), in);
            else code = 404;
            ex.sendResponseHeaders(code, out.getBytes().length);
            ex.getResponseBody().write(out.getBytes());
            ex.close();
        });
        server.start();
        registry.add("app.storage.url", () -> "http://127.0.0.1:" + server.getAddress().getPort());
        registry.add("app.storage.service-key", () -> "service");
    }

    @AfterAll
    static void stop() { server.stop(0); }

    @BeforeEach
    void reset() {
        files.clear();
        open = null;
        down = false;
    }

    @Test
    void everyTableIsCopied() {
        Set<String> all = entities.getMetamodel().getEntities().stream()
                .map(e -> e.getJavaType().getAnnotation(Table.class).name()).collect(Collectors.toSet());
        all.remove("email_messages");
        assertEquals(all, Set.copyOf(BackupService.TABLES), "a new table must be added to the backup");
    }

    @Test
    void savesOneCopyADayInAPrivateFolderAndKeepsThirty() throws Exception {
        products.save(Product.builder().slug("backup-palm").name("Backup Palm").category("Palms").price(100).mrp(100)
                .image("").stock(1).isActive(false).build());
        for (int i = 1; i <= 35; i++) files.put("sango-" + LocalDate.of(2026, 1, 1).plusDays(i) + ".sql.gz", new byte[0]);
        files.put("something-else.txt", new byte[0]);
        backups.daily();
        assertEquals(false, open);
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));
        byte[] first = files.get("sango-" + today + ".sql.gz");
        String sql = new String(new GZIPInputStream(new ByteArrayInputStream(first)).readAllBytes(), StandardCharsets.UTF_8);
        assertTrue(sql.contains("insert into public.products (") && sql.contains("'backup-palm'"));
        assertEquals(31, files.size());
        assertTrue(files.containsKey("something-else.txt"), "only its own files are removed");

        backups.daily();
        assertSame(first, files.get("sango-" + today + ".sql.gz"));
        assertEquals(new BackupService.Status(true, today, 30, null), backups.status());
    }

    @Test
    void refusesAPublicFolderAndReportsProblems() {
        open = true;
        backups.daily();
        assertTrue(files.isEmpty());
        assertNotNull(backups.status().problem());

        down = true;
        backups.daily();
        assertNotNull(backups.status().problem());

        down = false;
        open = false;
        backups.daily();
        assertNull(backups.status().problem());
    }

    @Test
    void bringsBackLostRowsExactly() {
        String message = "It's a 'test'; drop table orders;\n-- \u20b9500 \\ \"quoted\"";
        UUID id = enquiries.save(Enquiry.builder().name("O'Brien").email("a@b.test").message(message).build()).getId();
        Map<String, Object> before = db.queryForMap("select * from enquiries where id = ?", id);
        String copy = backups.create();
        enquiries.deleteById(id);
        String lost = copy.substring(copy.indexOf("insert into public.enquiries"), copy.indexOf("commit;"));
        // H2 writes its own names in capitals; in Postgres the quoted names match as they are
        String columns = lost.substring(lost.indexOf('('), lost.indexOf(')') + 1);
        lost = lost.replace(columns, columns.replace("\"", ""));
        db.execute(lost);
        db.execute(lost);
        assertEquals(before, db.queryForMap("select * from enquiries where id = ?", id));
    }
}
