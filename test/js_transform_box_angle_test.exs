defmodule Etcher.JsTransformBoxAngleTest do
  @moduledoc """
  Runs `test/js/transform_box_angle_test.js`.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/transform_box_angle_test.js", __DIR__)

  test "the selection frame keeps the angle it was turned to" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js transform box angle checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "transform box angle checks failed:\n\n#{output}"
    end
  end
end
